import { v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireAccess } from "./access";

const DAY = 86_400_000;
/** Small on purpose: a mailbox that suddenly sends hundreds of emails gets marked as spam. */
const dailyLimit = () => Number(process.env.OUTREACH_DAILY_LIMIT) || 20;

const optedOut = (ctx: MutationCtx, email: string) =>
  ctx.db.query("optOuts").withIndex("by_email", (q) => q.eq("email", email)).first();

/**
 * Reserve one email just before it is sent. Returns who to send to, or why not.
 * This is the only way to get permission to send, so the rules here can't be skipped.
 */
export const claim = mutation({
  args: { id: v.id("leads") },
  handler: async (ctx, { id }) => {
    const sentBy = await requireAccess(ctx);
    const lead = await ctx.db.get(id);
    const email = lead?.email.split(",")[0].trim().toLowerCase();
    if (!lead || !email) return { skip: "No email address." };
    if (lead.optedOut || lead.status === "not_interested" || (await optedOut(ctx, email))) return { skip: "They asked not to be contacted, or aren't interested." };
    const before = await ctx.db.query("outreach").withIndex("by_email", (q) => q.eq("email", email)).collect();
    if (before.some((o) => o.status !== "failed")) return { skip: "Already emailed." };
    const today = await ctx.db.query("outreach").withIndex("by_creation_time", (q) => q.gt("_creationTime", Date.now() - DAY)).collect();
    if (today.filter((o) => o.status !== "failed").length >= dailyLimit()) return { stop: `That's ${dailyLimit()} emails in 24 hours, the daily limit. Send the rest tomorrow.` };
    const outreachId = await ctx.db.insert("outreach", { email, slug: lead.slug, status: "sending", sentBy });
    return { send: { outreachId, email, slug: lead.slug, name: lead.name, city: lead.city, category: lead.category } };
  },
});

export const settle = mutation({
  args: { outreachId: v.id("outreach"), status: v.union(v.literal("sent"), v.literal("failed")), error: v.optional(v.string()) },
  handler: async (ctx, { outreachId, status, error }) => {
    await requireAccess(ctx);
    const row = await ctx.db.get(outreachId);
    if (row?.status !== "sending") return;
    await ctx.db.patch(outreachId, { status, error: error?.slice(0, 500) });
    if (status !== "sent") return;
    const lead = await ctx.db.query("leads").withIndex("by_slug", (q) => q.eq("slug", row.slug)).first();
    if (lead) await ctx.db.patch(lead._id, { emailedAt: Date.now(), ...(lead.status === "new" && { status: "contacted" as const }) });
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
    if (lead) await ctx.db.patch(lead._id, { optedOut: true, status: "not_interested", updatedAt: Date.now() });
  },
});
