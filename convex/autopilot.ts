import { v, type Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalAction, internalMutation, mutation, query } from "./_generated/server";
import { requireAccess } from "./access";
import { addLeads } from "./leads";
import { finish, reserve, today } from "./outreach";
import { leadV, placeV, templateV } from "./schema";

/**
 * The autopilot finds businesses, checks they really have no website, and emails each a design.
 * Convex keeps the schedule and the rules. The website does the searching and sending, because it
 * has the data code and the mailbox. They share AUTOPILOT_SECRET.
 */
const ME = "autopilot";
const settings = (ctx: QueryCtx) => ctx.db.query("autopilot").first();
const ready = () => Boolean(process.env.SITE_URL && (process.env.AUTOPILOT_SECRET ?? "").length >= 24);

export const status = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx);
    const row = await settings(ctx);
    const queue = await ctx.db.query("leads").withIndex("by_queued", (q) => q.eq("queued", true)).take(500);
    return { ready: ready(), row, waiting: queue.length, ...(await today(ctx)) };
  },
});

export const configure = mutation({
  args: { on: v.boolean(), places: v.array(placeV), types: v.array(v.string()), template: templateV },
  handler: async (ctx, { on, places, types, template }) => {
    await requireAccess(ctx);
    if (on && !ready()) throw new Error("The autopilot isn't set up yet");
    if (on && !places.length) throw new Error("Add at least one place");
    if (places.length > 100 || template.message.length > 3000 || !template.message.includes("{link}") || !template.subject.trim()) throw new Error("Check the settings");
    const old = await settings(ctx);
    // Places keep their progress, unless the business types changed.
    const sameTypes = JSON.stringify([...(old?.types ?? [])].sort()) === JSON.stringify([...types].sort());
    const next = {
      on, types, template, failures: 0,
      places: places.map((p) => {
        const before = sameTypes && old?.places.find((o) => o.label === p.label && o.radius === p.radius);
        return { ...p, offset: before ? before.offset : 0, done: before ? before.done : false };
      }),
      note: on ? "Turned on. It works on weekdays, during US working hours." : "Turned off.",
      noteAt: Date.now(),
    };
    if (old) await ctx.db.patch(old._id, next); else await ctx.db.insert("autopilot", next);
  },
});

async function note(ctx: MutationCtx, text: string, more: { on?: boolean; failures?: number } = {}) {
  const row = await settings(ctx);
  if (row) await ctx.db.patch(row._id, { note: text, noteAt: Date.now(), ...more });
}

/** Turn it off and say why. The only time the owner hears from it, apart from an interested client. */
async function halt(ctx: MutationCtx, why: string) {
  await note(ctx, why, { on: false });
  await ctx.scheduler.runAfter(0, internal.autopilot.tellOwner, { attempt: 1, subject: "Your website outreach has paused", text: why, path: "/" });
}

/** Decide the one thing to do now. */
export const next = internalMutation({
  args: {},
  handler: async (ctx) => {
    const row = await settings(ctx);
    if (!row?.on || !ready()) return null;

    // Many opt-outs mean the emails are unwelcome, and would soon be treated as spam.
    const recent = await ctx.db.query("outreach").order("desc").take(50);
    if (recent.filter((o) => o.optedOut).length >= 5) {
      await halt(ctx, "5 of the last 50 businesses opted out, so sending has paused to protect your email address. Change the message or the business types, then send a few by hand before turning it on again.");
      return null;
    }
    const { sent, limit } = await today(ctx);
    if (sent >= limit) return null;

    const queue = await ctx.db.query("leads").withIndex("by_queued", (q) => q.eq("queued", true)).take(25);
    for (const lead of queue) {
      const { send } = await reserve(ctx, lead._id, ME);
      if (send) return { send, template: row.template };
      await ctx.db.patch(lead._id, { queued: undefined });
    }
    if (queue.length) return null; // more next time

    const place = row.places.find((p) => !p.done);
    if (place) return { find: { place, types: row.types } };
    await halt(ctx, "Every place on your list has been searched and emailed. Add more places to keep going.");
    return null;
  },
});

export const found = internalMutation({
  args: { label: v.string(), leads: v.array(leadV), offset: v.number(), done: v.boolean() },
  handler: async (ctx, { label, leads, offset, done }) => {
    const row = await settings(ctx);
    if (!row) return;
    const added = await addLeads(ctx, leads, ME, true);
    await ctx.db.patch(row._id, { places: row.places.map((p) => (p.label === label ? { ...p, offset, done } : p)) });
    await note(ctx, `Found ${added} new businesses in ${label}.`, { failures: 0 });
  },
});

export const sent = internalMutation({
  args: { outreachId: v.id("outreach"), result: v.union(v.literal("sent"), v.literal("failed"), v.literal("website")), error: v.string(), again: v.boolean() },
  handler: async (ctx, { outreachId, result, error, again }) => {
    const lead = await finish(ctx, outreachId, result === "sent" ? "sent" : "failed", error);
    if (!lead) return;
    if (result === "website") {
      await ctx.db.patch(lead._id, { status: "not_interested", notes: `${lead.notes}\nAlready has a website: ${error}`.trim() });
      await note(ctx, `Skipped ${lead.name}: it already has a website.`, { failures: 0 });
    } else if (result === "sent") await note(ctx, `Emailed ${lead.name}.`, { failures: 0 });
    else if (again) await ctx.db.patch(lead._id, { queued: true });
  },
});

export const problem = internalMutation({
  args: { error: v.string() },
  handler: async (ctx, { error }) => {
    const row = await settings(ctx);
    if (!row) return;
    const failures = row.failures + 1;
    await note(ctx, `Problem: ${error.slice(0, 300)}`, { failures });
    if (failures >= 3) await halt(ctx, `It stopped after 3 problems in a row. The last one: ${error.slice(0, 300)}`);
  },
});

/** An answer from the website. `known` is false when it may have done the work without telling us. */
async function site(body: unknown): Promise<{ ok: true; data: any } | { ok: false; known: boolean; error: string }> {
  try {
    const r = await fetch(`${process.env.SITE_URL!.trim().replace(/\/+$/, "")}/api/autopilot`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.AUTOPILOT_SECRET}` },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => null);
    if (r.ok && data) return { ok: true, data };
    return { ok: false, known: typeof data?.error === "string", error: data?.error ?? `The website answered with error ${r.status}.` };
  } catch {
    return { ok: false, known: false, error: "The website didn't answer." };
  }
}

type Next = {
  send?: { outreachId: Id<"outreach">; email: string; slug: string; name: string; city: string; category: string; phone: string };
  template?: Infer<typeof templateV>;
  find?: { place: Infer<typeof placeV> & { offset: number }; types: string[] };
} | null;

export const tick = internalAction({
  args: {},
  handler: async (ctx) => {
    const todo: Next = await ctx.runMutation(internal.autopilot.next, {});
    if (todo?.find) {
      const { place, types } = todo.find;
      const r = await site({ do: "find", place, types, offset: place.offset });
      if (!r.ok) return void (await ctx.runMutation(internal.autopilot.problem, { error: r.error }));
      await ctx.runMutation(internal.autopilot.found, { label: place.label, leads: r.data.leads, offset: r.data.offset, done: r.data.done });
    }
    if (todo?.send) {
      const { outreachId, ...lead } = todo.send;
      const r = await site({ do: "send", lead, template: todo.template });
      // No clear answer: the email may have gone out, so it stays reserved and is never repeated.
      if (!r.ok) {
        if (r.known) await ctx.runMutation(internal.autopilot.sent, { outreachId, result: "failed", error: r.error, again: true });
        return void (await ctx.runMutation(internal.autopilot.problem, { error: r.error }));
      }
      const { status, error = "", stop = false } = r.data as { status: "sent" | "failed" | "unsure" | "website"; error?: string; stop?: boolean };
      if (status !== "unsure") await ctx.runMutation(internal.autopilot.sent, { outreachId, result: status, error, again: stop });
      if (stop) await ctx.runMutation(internal.autopilot.problem, { error });
    }
  },
});

/** Email the owner, trying again later if the website or mail server is down. */
export const tellOwner = internalAction({
  args: { subject: v.string(), text: v.string(), path: v.string(), attempt: v.number() },
  handler: async (ctx, { attempt, ...message }) => {
    if (ready()) {
      const r = await site({ do: "tell", ...message });
      if (r.ok && r.data.status !== "failed") return;
    }
    if (attempt < 6) await ctx.scheduler.runAfter(5 * 60_000 * 3 ** (attempt - 1), internal.autopilot.tellOwner, { ...message, attempt: attempt + 1 });
  },
});
