import { paginationOptsValidator } from "convex/server";
import { v, type Infer } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireAccess } from "./access";
import { leadV, statusV } from "./schema";

const BATCH = 100;

/** Such as joes-plumbing-k3x9q2mf7a: readable, and not guessable from the name. */
function newSlug(name: string) {
  const words = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const tail = Array.from({ length: 10 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)]).join("");
  return `${words || "design"}-${tail}`;
}

export const list = query({
  args: { status: v.optional(statusV), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { status, paginationOpts }) => {
    await requireAccess(ctx);
    const table = ctx.db.query("leads");
    const rows = status ? table.withIndex("by_status", (q) => q.eq("status", status)) : table;
    return await rows.order("desc").paginate(paginationOpts);
  },
});

/** Which of these businesses are already on the list. */
export const saved = query({
  args: { placeIds: v.array(v.string()) },
  handler: async (ctx, { placeIds }) => {
    await requireAccess(ctx);
    const found = await Promise.all(placeIds.slice(0, 1000).map((id) =>
      ctx.db.query("leads").withIndex("by_place", (q) => q.eq("placeId", id)).first()));
    return found.flatMap((l) => (l ? [l.placeId] : []));
  },
});

/** Add businesses to the list. Ones already there keep their status and notes. */
export async function addLeads(ctx: MutationCtx, leads: Infer<typeof leadV>[], savedBy: string, queued?: true) {
  let added = 0;
  for (const { id: placeId, ...lead } of leads) {
    const existing = await ctx.db.query("leads").withIndex("by_place", (q) => q.eq("placeId", placeId)).first();
    if (existing) continue;
    await ctx.db.insert("leads", { placeId, ...lead, status: "new", notes: "", savedBy, updatedAt: Date.now(), slug: newSlug(lead.name), queued });
    added++;
  }
  return added;
}

export const save = mutation({
  args: { leads: v.array(leadV) },
  handler: async (ctx, { leads }) => {
    const savedBy = await requireAccess(ctx);
    if (leads.length > BATCH) throw new Error(`Save at most ${BATCH} at a time`);
    return await addLeads(ctx, leads, savedBy);
  },
});

export const update = mutation({
  args: { id: v.id("leads"), status: v.optional(statusV), notes: v.optional(v.string()) },
  handler: async (ctx, { id, status, notes }) => {
    await requireAccess(ctx);
    await ctx.db.patch(id, {
      ...(status && { status }), ...(notes !== undefined && { notes: notes.slice(0, 5000) }), updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("leads") },
  handler: async (ctx, { id }) => {
    await requireAccess(ctx);
    await ctx.db.delete(id);
  },
});
