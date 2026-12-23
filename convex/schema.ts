import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const statusV = v.union(
  v.literal("new"), v.literal("contacted"), v.literal("interested"), v.literal("won"), v.literal("not_interested"),
);
/** A search result as the website sends it. `id` is the business's id in the Overture dataset. */
export const leadV = v.object({
  id: v.string(), name: v.string(), category: v.string(), phone: v.string(), email: v.string(),
  social: v.string(), address: v.string(), city: v.string(), state: v.string(), zip: v.string(), confidence: v.number(),
});

export default defineSchema({
  // One shared list for everyone allowed in, so two people don't contact the same business.
  leads: defineTable({
    placeId: v.string(),
    ...leadV.omit("id").fields,
    status: statusV,
    notes: v.string(),
    savedBy: v.string(), // email
    updatedAt: v.number(),
    slug: v.string(), // the address of this business's design: /p/<slug>
    emailedAt: v.optional(v.number()),
    optedOut: v.optional(v.boolean()),
  }).index("by_place", ["placeId"]).index("by_status", ["status"]).index("by_slug", ["slug"]),

  // Every outreach email. Kept when a lead is removed, so nobody is emailed twice.
  outreach: defineTable({
    email: v.string(),
    slug: v.string(),
    // sending: handed to the mail server. failed: definitely not sent, so it may be tried again.
    status: v.union(v.literal("sending"), v.literal("sent"), v.literal("failed")),
    sentBy: v.string(),
    error: v.optional(v.string()),
  }).index("by_email", ["email"]).index("by_slug", ["slug"]),

  // People who asked not to be contacted. Never delete these.
  optOuts: defineTable({ email: v.string() }).index("by_email", ["email"]),
});
