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

export const placeV = v.object({ label: v.string(), lat: v.number(), lon: v.number(), radius: v.number() });
export const templateV = v.object({ subject: v.string(), message: v.string() });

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
    queued: v.optional(v.boolean()), // waiting for the autopilot to email it
    // They pressed "I like it" on their design.
    interest: v.optional(v.object({ name: v.string(), contact: v.string(), message: v.string(), at: v.number() })),
  }).index("by_queued", ["queued"]).index("by_place", ["placeId"]).index("by_status", ["status"]).index("by_slug", ["slug"]),

  // Every outreach email. Kept when a lead is removed, so nobody is emailed twice.
  outreach: defineTable({
    email: v.string(),
    slug: v.string(),
    // sending: handed to the mail server. failed: definitely not sent, so it may be tried again.
    status: v.union(v.literal("sending"), v.literal("sent"), v.literal("failed")),
    sentBy: v.string(),
    error: v.optional(v.string()),
    optedOut: v.optional(v.boolean()),
  }).index("by_email", ["email"]).index("by_slug", ["slug"]),

  // The autopilot's settings and progress. One row.
  autopilot: defineTable({
    on: v.boolean(),
    places: v.array(v.object({ ...placeV.fields, offset: v.number(), done: v.boolean() })),
    types: v.array(v.string()),
    template: templateV,
    perDay: v.optional(v.number()),
    failures: v.number(), // in a row
    note: v.string(), // what it did last, or why it stopped
    noteAt: v.number(),
  }),

  // Where the website is and who owns it, noted when the owner signs in. One row.
  home: defineTable({ site: v.string(), owner: v.string() }),

  // Proof, for the website, that a request really came from here. Gone once answered.
  jobs: defineTable({ token: v.string() }).index("by_token", ["token"]),

  // People who asked not to be contacted. Never delete these.
  optOuts: defineTable({ email: v.string() }).index("by_email", ["email"]),
});
