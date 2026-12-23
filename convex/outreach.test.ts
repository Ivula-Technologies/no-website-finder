/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "./**/*.js", "!./**/*.test.ts"]);
const lead = (n: number, email = `joe${n}@gmail.test`) => ({
  id: `p${n}`, name: `Joe ${n}`, category: "Plumbing", phone: "(423) 555-0101", email, social: "",
  address: "1 Main St", city: "Chattanooga", state: "TN", zip: "37402", confidence: 0.9,
});
beforeEach(() => { vi.stubEnv("ALLOWED_EMAILS", "owner@ivula.test"); vi.stubEnv("OUTREACH_DAILY_LIMIT", "2"); });
afterEach(() => vi.unstubAllEnvs());

async function setup(...leads: ReturnType<typeof lead>[]) {
  const pub = convexTest(schema, modules);
  const me = pub.withIdentity({ email: "owner@ivula.test", emailVerified: true });
  await me.mutation(api.leads.save, { leads });
  const rows = async () => (await me.query(api.leads.list, { paginationOpts: { cursor: null, numItems: 50 } })).page.reverse();
  return { pub, me, rows, ids: (await rows()).map((r) => r._id) };
}

it("emails each address once, and marks the lead contacted", async () => {
  const { me, ids, rows } = await setup(lead(1), lead(2, "JOE1@gmail.test, other@gmail.test"), lead(3, ""));
  const { send } = await me.mutation(api.outreach.claim, { id: ids[0] });
  expect(send?.email).toBe("joe1@gmail.test");
  // Even while the first is still being sent, and for another listing with the same address.
  expect(await me.mutation(api.outreach.claim, { id: ids[0] })).toEqual({ skip: "Already emailed." });
  expect(await me.mutation(api.outreach.claim, { id: ids[1] })).toEqual({ skip: "Already emailed." });
  expect(await me.mutation(api.outreach.claim, { id: ids[2] })).toEqual({ skip: "No email address." });
  await me.mutation(api.outreach.settle, { outreachId: send!.outreachId, status: "sent" });
  expect((await rows())[0]).toMatchObject({ status: "contacted", emailedAt: expect.any(Number) });
  // Removing and saving again doesn't reset it.
  await me.mutation(api.leads.remove, { id: ids[0] });
  await me.mutation(api.leads.save, { leads: [lead(1)] });
  expect(await me.mutation(api.outreach.claim, { id: (await rows()).at(-1)!._id })).toEqual({ skip: "Already emailed." });
});

it("may retry a failure, and stops at the daily limit", async () => {
  const { me, ids } = await setup(lead(1), lead(2), lead(3));
  const { send } = await me.mutation(api.outreach.claim, { id: ids[0] });
  await me.mutation(api.outreach.settle, { outreachId: send!.outreachId, status: "failed", error: "refused" });
  expect((await me.mutation(api.outreach.claim, { id: ids[0] })).send).toBeTruthy();
  expect((await me.mutation(api.outreach.claim, { id: ids[1] })).send).toBeTruthy();
  expect((await me.mutation(api.outreach.claim, { id: ids[2] })).stop).toContain("daily limit");
});

it("lets anyone with the link see the design or opt out, for good", async () => {
  const { pub, me, ids, rows } = await setup(lead(1));
  const { slug } = (await rows())[0];
  const shown = await pub.query(api.outreach.design, { slug });
  expect(shown).toMatchObject({ name: "Joe 1" });
  expect(Object.keys(shown!)).not.toEqual(expect.arrayContaining(["email"]));
  expect(Object.keys(shown!)).not.toEqual(expect.arrayContaining(["notes"]));
  await pub.mutation(api.outreach.optOut, { slug });
  expect(await pub.query(api.outreach.design, { slug })).toBeNull();
  await me.mutation(api.leads.update, { id: ids[0], status: "new" });
  expect((await me.mutation(api.outreach.claim, { id: ids[0] })).skip).toContain("not to be contacted");
  await me.mutation(api.leads.remove, { id: ids[0] });
  await me.mutation(api.leads.save, { leads: [lead(1)] });
  expect((await me.mutation(api.outreach.claim, { id: (await rows())[0]._id })).skip).toContain("not to be contacted");
});
