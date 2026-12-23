/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "./**/*.js", "!./**/*.test.ts"]);
const lead = {
  id: "p1", name: "Joe's Plumbing", category: "Plumbing", phone: "(423) 555-0101", email: "", social: "",
  address: "1 Main St", city: "Chattanooga", state: "TN", zip: "37402", confidence: 0.9,
};
const page = { paginationOpts: { cursor: null, numItems: 10 } };
beforeEach(() => vi.stubEnv("ALLOWED_EMAILS", "Owner@ivula.test, second@ivula.test"));
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["nobody signed in", null, undefined],
  ["an email not on the list", { email: "stranger@x.test", emailVerified: true }, undefined],
  ["an unverified email", { email: "owner@ivula.test", emailVerified: false }, undefined],
  ["an empty list", { email: "owner@ivula.test", emailVerified: true }, ""],
])("refuses %s everywhere", async (_, who, allowed) => {
  if (allowed !== undefined) vi.stubEnv("ALLOWED_EMAILS", allowed);
  const base = convexTest(schema, modules);
  const id = await base.run((ctx) => {
    const { id: placeId, ...rest } = lead;
    return ctx.db.insert("leads", { placeId, ...rest, status: "new", notes: "", savedBy: "a", updatedAt: 0, slug: "joe-1" });
  });
  const t = who ? base.withIdentity(who) : base;
  expect(await t.query(api.access.mine)).toBe(false);
  await expect(t.query(api.leads.list, page)).rejects.toThrow("access");
  await expect(t.query(api.leads.saved, { placeIds: ["p1"] })).rejects.toThrow("access");
  await expect(t.mutation(api.leads.save, { leads: [lead] })).rejects.toThrow("access");
  await expect(t.mutation(api.leads.update, { id, notes: "x" })).rejects.toThrow("access");
  await expect(t.mutation(api.leads.remove, { id })).rejects.toThrow("access");
  await expect(t.mutation(api.outreach.claim, { id })).rejects.toThrow("access");
});

it("shares one list, without duplicates or lost notes", async () => {
  const base = convexTest(schema, modules);
  const owner = base.withIdentity({ email: "owner@ivula.test", emailVerified: true });
  const second = base.withIdentity({ email: "second@ivula.test", emailVerified: true });
  expect(await owner.mutation(api.leads.save, { leads: [lead, { ...lead, id: "p2" }] })).toBe(2);
  const { page: rows } = await second.query(api.leads.list, page);
  await second.mutation(api.leads.update, { id: rows[0]._id, status: "contacted", notes: "Call back" });
  expect(await owner.mutation(api.leads.save, { leads: [lead, { ...lead, id: "p2" }] })).toBe(0);
  const { page: contacted } = await owner.query(api.leads.list, { ...page, status: "contacted" });
  expect(contacted).toMatchObject([{ notes: "Call back", savedBy: "owner@ivula.test" }]);
  expect(await owner.query(api.leads.saved, { placeIds: ["p1", "p2", "p3"] })).toEqual(["p1", "p2"]);
  await owner.mutation(api.leads.remove, { id: rows[0]._id });
  expect((await owner.query(api.leads.list, page)).page).toHaveLength(1);
});
