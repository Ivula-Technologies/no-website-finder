/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "./**/*.js", "!./**/*.test.ts"]);
const lead = (n: number) => ({
  id: `p${n}`, name: `Joe ${n}`, category: "Plumbing", phone: "(423) 555-0101", email: `joe${n}@gmail.test`, social: "",
  address: "1 Main St", city: "Chattanooga", state: "TN", zip: "37402", confidence: 0.9,
});
const place = { label: "Chattanooga, TN", lat: 35, lon: -85.3, radius: 10 };
const template = { subject: "Hi {business}", message: "See {link}" };
const all = { paginationOpts: { cursor: null, numItems: 50 } };
let answers: unknown[] = [];
let asked: any[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ALLOWED_EMAILS", "owner@ivula.test");
  vi.stubEnv("SITE_URL", "https://site.test/");
  vi.stubEnv("AUTOPILOT_SECRET", "x".repeat(32));
  answers = []; asked = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe("https://site.test/api/autopilot");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${"x".repeat(32)}`);
    asked.push(JSON.parse(init.body as string));
    const a = answers.shift();
    if (a === "down") throw new Error("down");
    if (a === "gateway") return new Response("<html>", { status: 504 });
    return Response.json(a ?? { status: "sent" });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function setup(on = true) {
  const pub = convexTest(schema, modules);
  const me = pub.withIdentity({ email: "owner@ivula.test", emailVerified: true });
  await me.mutation(api.autopilot.configure, { on, places: [place], types: [], template });
  return {
    pub, me, tick: () => pub.action(internal.autopilot.tick, {}),
    rows: async () => (await me.query(api.leads.list, all)).page.reverse(),
    status: () => me.query(api.autopilot.status, {}),
    settle: () => pub.finishAllScheduledFunctions(vi.runAllTimers),
  };
}
const find = (n: number, done = true) => ({ leads: Array.from({ length: n }, (_, i) => lead(i + 1)), offset: n, done });

it("does nothing when off, and only the owner can change it", async () => {
  const { pub, tick } = await setup(false);
  await tick();
  expect(asked).toEqual([]);
  await expect(pub.query(api.autopilot.status, {})).rejects.toThrow("access");
  await expect(pub.mutation(api.autopilot.configure, { on: true, places: [place], types: [], template })).rejects.toThrow("access");
});

it("finds, then emails one at a time up to the daily limit of a new mailbox", async () => {
  const { tick, rows, status } = await setup();
  answers = [find(8)];
  for (let i = 0; i < 12; i++) await tick();
  expect(asked.map((a) => a.do)).toEqual(["find", ...Array(5).fill("send")]);
  expect(new Set(asked.slice(1).map((a) => a.lead.email)).size).toBe(5);
  expect((await rows()).filter((r) => r.status === "contacted")).toHaveLength(5);
  expect(await status()).toMatchObject({ sent: 5, limit: 5, waiting: 3 });
});

it("skips a business that has a website, without using up the limit", async () => {
  const { tick, rows, status } = await setup();
  answers = [find(1), { status: "website", error: "joe.test" }];
  await tick(); await tick();
  expect((await rows())[0]).toMatchObject({ status: "not_interested", notes: "Already has a website: joe.test" });
  expect((await status()).sent).toBe(0);
});

it("never repeats an email that may have been sent, and stops after 3 problems", async () => {
  const { tick, status, settle } = await setup();
  answers = [find(6), "down", "gateway", { status: "failed", error: "535 bad login", stop: true }];
  for (let i = 0; i < 6; i++) await tick();
  expect(asked.filter((a) => a.do === "send").map((a) => a.lead.name)).toEqual(["Joe 1", "Joe 2", "Joe 3"]);
  expect((await status()).row).toMatchObject({ on: false, note: expect.stringContaining("535 bad login") });
  expect((await status()).waiting).toBe(4); // Joe 3 certainly wasn't emailed, so is tried again
  await settle();
  expect(asked.filter((a) => a.do === "tell").map((a) => a.subject)).toEqual(["Your website outreach has paused"]);
});

it("pauses when many opt out", async () => {
  vi.stubEnv("OUTREACH_DAILY_LIMIT", "20");
  const { pub, tick, rows, status } = await setup();
  answers = [find(8)];
  for (let i = 0; i < 6; i++) await tick();
  for (const r of (await rows()).slice(0, 5)) await pub.mutation(api.outreach.optOut, { slug: r.slug });
  await tick();
  expect((await status()).row).toMatchObject({ on: false, note: expect.stringContaining("opted out") });
});

it("tells the owner once when a client likes the design, retrying if it can't", async () => {
  const { pub, me, rows, settle } = await setup(false);
  await me.mutation(api.leads.save, { leads: [lead(1)] });
  const { slug } = (await rows())[0];
  answers = ["down", { status: "sent" }];
  const like = { slug, name: "Joe", contact: "+1 423", message: "More blue" };
  expect(await pub.mutation(api.outreach.like, like)).toBe(true);
  expect(await pub.mutation(api.outreach.like, { ...like, message: "And a logo" })).toBe(true);
  await settle();
  expect(asked).toHaveLength(2);
  expect(asked[1]).toMatchObject({ do: "tell", subject: "Joe 1 likes their website design", text: expect.stringContaining("More blue") });
  expect((await rows())[0]).toMatchObject({ status: "interested", interest: { message: "And a logo" } });
  expect(await pub.mutation(api.outreach.like, { ...like, slug: "nope" })).toBe(false);
});
