import { v, type Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalAction, internalMutation, mutation, query } from "./_generated/server";
import { requireAccess } from "./access";
import type { ActionCtx } from "./_generated/server";
import { addLeads } from "./leads";
import { DAY, finish, reserve, today } from "./outreach";
import { leadV, placeV, templateV } from "./schema";

/**
 * The autopilot finds businesses, checks they really have no website, and emails each a design.
 * Convex keeps the schedule and the rules. The website does the searching and sending, because it
 * has the data code and the mailbox. It keeps going by itself: when the chosen places run out it
 * moves on to other US cities, and after problems it waits an hour and tries again.
 */
const ME = "autopilot";
const HOUR = 3_600_000;
const settings = (ctx: QueryCtx) => ctx.db.query("autopilot").first();

export const status = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx);
    const row = await settings(ctx);
    const queue = await ctx.db.query("leads").withIndex("by_queued", (q) => q.eq("queued", true)).take(500);
    return { row, waiting: queue.length, ...(await today(ctx)) };
  },
});

/** Called when the owner signs in, so the address never has to be typed in anywhere. */
export const register = mutation({
  args: { site: v.string() },
  handler: async (ctx, { site }) => {
    const owner = await requireAccess(ctx);
    if (!/^https:\/\/[a-z0-9.-]+$/.test(site)) return;
    const home = await ctx.db.query("home").first();
    if (!home) await ctx.db.insert("home", { site, owner });
    else if (home.site !== site || home.owner !== owner) await ctx.db.patch(home._id, { site, owner });
  },
});

export const configure = mutation({
  args: { on: v.boolean(), places: v.array(placeV), types: v.array(v.string()), template: templateV, perDay: v.number() },
  handler: async (ctx, { on, places, types, template, perDay }) => {
    await requireAccess(ctx);
    if (places.length > 2000 || !(perDay >= 1 && perDay <= 250) || template.message.length > 3000 || !template.message.includes("{link}") || !template.subject.trim()) throw new Error("Check the settings");
    const old = await settings(ctx);
    // Places keep their progress, unless the business types changed.
    const sameTypes = JSON.stringify([...(old?.types ?? [])].sort()) === JSON.stringify([...types].sort());
    const next = {
      on, types, template, perDay: Math.round(perDay), failures: 0,
      places: places.map((p) => {
        const before = sameTypes && old?.places.find((o) => o.label === p.label && o.radius === p.radius);
        return { ...p, offset: before ? before.offset : 0, done: before ? before.done : false };
      }),
      note: on ? "Turned on. It starts within 5 minutes." : "Turned off.",
      noteAt: Date.now(),
    };
    if (old) await ctx.db.patch(old._id, next); else await ctx.db.insert("autopilot", next);
  },
});

async function note(ctx: MutationCtx, text: string, failures = 0) {
  const row = await settings(ctx);
  if (row) await ctx.db.patch(row._id, { note: text, noteAt: Date.now(), failures });
}

/** Decide the one thing to do now. */
export const next = internalMutation({
  args: {},
  handler: async (ctx) => {
    const row = await settings(ctx);
    if (!row?.on) return null;
    if (row.failures >= 3 && Date.now() - row.noteAt < HOUR) return null;

    const queue = await ctx.db.query("leads").withIndex("by_queued", (q) => q.eq("queued", true)).take(25);
    if (queue.length) {
      // Spread the day's emails out evenly: a burst looks like spam.
      const { sent, limit } = await today(ctx);
      // One that failed never went out, so there's nothing to wait for.
      const last = await ctx.db.query("outreach").order("desc").filter((q) => q.neq(q.field("status"), "failed")).first();
      if (sent >= limit || (last && Date.now() - last._creationTime < DAY / limit - 60_000)) return null;
      for (const lead of queue) {
        const { send } = await reserve(ctx, lead._id, ME);
        if (send) return { send, template: row.template };
        await ctx.db.patch(lead._id, { queued: undefined });
      }
      return null; // more next time
    }
    const place = row.places.find((p) => !p.done);
    return place ? { find: { place, types: row.types } } : { more: row.places.map((p) => p.label) };
  },
});

export const addPlace = internalMutation({
  args: { place: placeV },
  handler: async (ctx, { place }) => {
    const row = await settings(ctx);
    if (!row || row.places.some((p) => p.label === place.label)) return;
    await ctx.db.patch(row._id, { places: [...row.places, { ...place, offset: 0, done: false }] });
    await note(ctx, `Moving on to ${place.label}.`);
  },
});

export const found = internalMutation({
  args: { label: v.string(), leads: v.array(leadV), offset: v.number(), done: v.boolean() },
  handler: async (ctx, { label, leads, offset, done }) => {
    const row = await settings(ctx);
    if (!row) return;
    const added = await addLeads(ctx, leads, ME, true);
    await ctx.db.patch(row._id, { places: row.places.map((p) => (p.label === label ? { ...p, offset, done } : p)) });
    await note(ctx, `Found ${added} new businesses in ${label}.`);
  },
});

export const sent = internalMutation({
  args: { outreachId: v.id("outreach"), result: v.union(v.literal("sent"), v.literal("failed"), v.literal("website")), error: v.string(), again: v.boolean() },
  handler: async (ctx, { outreachId, result, error, again }) => {
    const lead = await finish(ctx, outreachId, result === "sent" ? "sent" : "failed", error);
    if (!lead) return;
    if (result === "website") {
      await ctx.db.patch(lead._id, { status: "not_interested", notes: `${lead.notes}\nAlready has a website: ${error}`.trim() });
      await note(ctx, `Skipped ${lead.name}: it already has a website.`);
    } else if (result === "sent") await note(ctx, `Emailed ${lead.name}.`);
    else if (again) await ctx.db.patch(lead._id, { queued: true });
  },
});

export const problem = internalMutation({
  args: { error: v.string(), skip: v.optional(v.string()) },
  handler: async (ctx, { error, skip }) => {
    const row = await settings(ctx);
    if (!row) return;
    const failures = row.failures + 1;
    await note(ctx, `Problem, trying again: ${error.slice(0, 300)}`, failures);
    // A place that can't be searched mustn't hold up the rest.
    if (skip && failures >= 3) await ctx.db.patch(row._id, { failures: 0, places: row.places.map((p) => (p.label === skip ? { ...p, done: true } : p)) });
    // Say so once. It keeps trying every hour, and carries on by itself.
    else if (failures === 3) await ctx.scheduler.runAfter(0, internal.autopilot.tellOwner, { attempt: 1, subject: "Your website outreach has a problem", text: `It keeps trying every hour. The last problem: ${error.slice(0, 300)}`, path: "/" });
  },
});

export const open = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const home = await ctx.db.query("home").first();
    if (home) await ctx.db.insert("jobs", { token });
    return home;
  },
});
export const close = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const job = await ctx.db.query("jobs").withIndex("by_token", (q) => q.eq("token", token)).first();
    if (job) await ctx.db.delete(job._id);
  },
});
/** The website asks this before doing anything, so nobody else can make it send. */
export const genuine = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const job = await ctx.db.query("jobs").withIndex("by_token", (q) => q.eq("token", token)).first();
    return Boolean(job && Date.now() - job._creationTime < 600_000);
  },
});

/** An answer from the website. `known` is false when it may have done the work without telling us. */
async function site(ctx: ActionCtx, body: object): Promise<{ ok: true; data: any } | { ok: false; known: boolean; blocked?: boolean; error: string }> {
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const home: { site: string; owner: string } | null = await ctx.runMutation(internal.autopilot.open, { token });
  if (!home) return { ok: false, known: true, error: "Sign in to the website once, so its address is known." };
  try {
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`${home.site}/api/autopilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, token, owner: home.owner }),
      });
      const text = await r.text();
      // The web host's bot check answered instead of the website, so nothing was done and it's safe to ask again.
      if (text.includes("wsidchk") || text.includes("<title>One moment, please")) {
        if (attempt >= 6) return { ok: false, known: true, blocked: true, error: "Your web host's bot check is blocking the autopilot. Ask the host to turn it off for this website." };
        await new Promise((done) => setTimeout(done, 5000));
        continue;
      }
      let data = null;
      try { data = JSON.parse(text); } catch { /* not from the website's code */ }
      if (r.ok && data) return { ok: true, data };
      return { ok: false, known: typeof data?.error === "string", error: data?.error ?? `The website answered with error ${r.status}.` };
    }
  } catch {
    return { ok: false, known: false, error: "The website didn't answer." };
  } finally {
    await ctx.runMutation(internal.autopilot.close, { token });
  }
}

type Next = {
  send?: { outreachId: Id<"outreach">; email: string; slug: string; name: string; city: string; category: string; phone: string };
  template?: Infer<typeof templateV>;
  more?: string[];
  find?: { place: Infer<typeof placeV> & { offset: number }; types: string[] };
} | null;

export const tick = internalAction({
  args: {},
  handler: async (ctx) => {
    const todo: Next = await ctx.runMutation(internal.autopilot.next, {});
    if (todo?.more) {
      const r = await site(ctx, { do: "place", skip: todo.more });
      if (r.ok && r.data.place) await ctx.runMutation(internal.autopilot.addPlace, { place: r.data.place });
      else await ctx.runMutation(internal.autopilot.problem, { error: r.ok ? "Every US city has been covered." : r.error });
    }
    if (todo?.find) {
      const { place, types } = todo.find;
      const r = await site(ctx, { do: "find", place, types, offset: place.offset });
      if (!r.ok) return void (await ctx.runMutation(internal.autopilot.problem, { error: r.error, skip: r.known && !r.blocked ? place.label : undefined }));
      await ctx.runMutation(internal.autopilot.found, { label: place.label, leads: r.data.leads, offset: r.data.offset, done: r.data.done });
    }
    if (todo?.send) {
      const { outreachId, ...lead } = todo.send;
      const r = await site(ctx, { do: "send", lead, template: todo.template });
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
    const r = await site(ctx, { do: "tell", ...message });
    if (r.ok && r.data.status !== "failed") return;
    if (attempt < 6) await ctx.scheduler.runAfter(5 * 60_000 * 3 ** (attempt - 1), internal.autopilot.tellOwner, { ...message, attempt: attempt + 1 });
  },
});
