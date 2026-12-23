import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireAccess } from "./access";

const DAY = 86_400_000;

/**
 * Small on purpose: a mailbox that suddenly sends hundreds of emails gets marked as spam.
 * It starts at 5 a day, then 10 after a week and 20 after two, unless OUTREACH_DAILY_LIMIT is set.
 */
export async function today(ctx: QueryCtx) {
  const recent = await ctx.db.query("outreach").withIndex("by_creation_time", (q) => q.gt("_creationTime", Date.now() - DAY)).collect();
  const first = await ctx.db.query("outreach").first();
  const age = first ? Date.now() - first._creationTime : 0;
  const limit = Number(process.env.OUTREACH_DAILY_LIMIT) || (age < 7 * DAY ? 5 : age < 14 * DAY ? 10 : 20);
  return { sent: recent.filter((o) => o.status !== "failed").length, limit };
}

const optedOut = (ctx: MutationCtx, email: string) =>
  ctx.db.query("optOuts").withIndex("by_email", (q) => q.eq("email", email)).first();

/**
 * Reserve one email just before it is sent. Returns who to send to, or why not.
 * This is the only way to get permission to send, so the rules here can't be skipped.
 */
export async function reserve(ctx: MutationCtx, id: Id<"leads">, sentBy: string) {
  const lead = await ctx.db.get(id);
  const email = lead?.email.split(",")[0].trim().toLowerCase();
  if (!lead || !email) return { skip: "No email address." };
  if (lead.optedOut || lead.status === "not_interested" || (await optedOut(ctx, email))) return { skip: "They asked not to be contacted, or aren't interested." };
  const before = await ctx.db.query("outreach").withIndex("by_email", (q) => q.eq("email", email)).collect();
  if (before.some((o) => o.status !== "failed")) return { skip: "Already emailed." };
  const { sent, limit } = await today(ctx);
  if (sent >= limit) return { stop: `That's ${limit} emails in 24 hours, the daily limit. Send the rest tomorrow.` };
  const outreachId = await ctx.db.insert("outreach", { email, slug: lead.slug, status: "sending", sentBy });
  if (lead.queued) await ctx.db.patch(id, { queued: undefined });
  return { send: { outreachId, email, slug: lead.slug, name: lead.name, city: lead.city, category: lead.category, phone: lead.phone } };
}

export async function finish(ctx: MutationCtx, outreachId: Id<"outreach">, status: "sent" | "failed", error?: string) {
  const row = await ctx.db.get(outreachId);
  if (row?.status !== "sending") return null;
  await ctx.db.patch(outreachId, { status, error: error?.slice(0, 500) });
  const lead = await ctx.db.query("leads").withIndex("by_slug", (q) => q.eq("slug", row.slug)).first();
  if (lead && status === "sent") await ctx.db.patch(lead._id, { emailedAt: Date.now(), ...(lead.status === "new" && { status: "contacted" as const }) });
  return lead;
}

export const claim = mutation({
  args: { id: v.id("leads") },
  handler: async (ctx, { id }) => reserve(ctx, id, await requireAccess(ctx)),
});

export const settle = mutation({
  args: { outreachId: v.id("outreach"), status: v.union(v.literal("sent"), v.literal("failed")), error: v.optional(v.string()) },
  handler: async (ctx, { outreachId, status, error }) => {
    await requireAccess(ctx);
    await finish(ctx, outreachId, status, error);
  },
});

/** Public: what the design page shows. Only what is already in the business's public listing. */
export const design = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const l = await ctx.db.query("leads").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!l || l.optedOut) return null;
    return { name: l.name, category: l.category, phone: l.phone, address: l.address, city: l.city, state: l.state, zip: l.zip };
  },
});

/** Public: the link in every email. Stops all contact and takes the design down. */
export const optOut = mutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const lead = await ctx.db.query("leads").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    const sent = await ctx.db.query("outreach").withIndex("by_slug", (q) => q.eq("slug", slug)).collect();
    const emails = new Set([...sent.map((o) => o.email), ...(lead?.email ?? "").split(",").map((e) => e.trim().toLowerCase())].filter(Boolean));
    for (const email of emails) if (!(await optedOut(ctx, email))) await ctx.db.insert("optOuts", { email });
    for (const o of sent) await ctx.db.patch(o._id, { optedOut: true });
    if (lead) await ctx.db.patch(lead._id, { optedOut: true, status: "not_interested", queued: undefined, updatedAt: Date.now() });
  },
});

/** Public: someone pressed "I like it" on their design. Tells the owner, at most once an hour per business. */
export const like = mutation({
  args: { slug: v.string(), name: v.string(), contact: v.string(), message: v.string() },
  handler: async (ctx, { slug, name, contact, message }) => {
    const lead = await ctx.db.query("leads").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!lead || lead.optedOut) return false;
    const at = Date.now();
    const interest = { name: name.trim().slice(0, 100), contact: contact.trim().slice(0, 200), message: message.trim().slice(0, 2000), at };
    const told = lead.interest && at - lead.interest.at < 3_600_000;
    await ctx.db.patch(lead._id, { interest: told ? { ...interest, at: lead.interest!.at } : interest, queued: undefined, updatedAt: at, ...(lead.status !== "won" && { status: "interested" as const }) });
    if (!told) {
      await ctx.scheduler.runAfter(0, internal.autopilot.tellOwner, {
        attempt: 1,
        subject: `${lead.name} likes their website design`,
        text: [
          `${lead.name} (${lead.category}, ${lead.city}, ${lead.state}) pressed "I like it" on the design you sent.`,
          "",
          `Name: ${interest.name || "not given"}`,
          `How to reach them: ${interest.contact || [lead.phone, lead.email].filter(Boolean).join(" or ")}`,
          `Message: ${interest.message || "none"}`,
          "",
          `Business phone: ${lead.phone || "none"}`,
          `Business email: ${lead.email || "none"}`,
        ].join("\n"),
        path: `/p/${slug}`,
      });
    }
    return true;
  },
});
