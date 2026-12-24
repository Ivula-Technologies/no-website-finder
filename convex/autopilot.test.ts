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
  answers = []; asked = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe("https://site.test/api/autopilot");
    const body = JSON.parse(init.body as string);
    expect(body.token).toMatch(/^[0-9a-f]{64}$/);
    expect(body.owner).toBe("owner@ivula.test");
    asked.push(body);
    const a = answers.shift();
    if (a === "down") throw new Error("down");
    if (a === "botcheck") return new Response("<html><title>One moment, please...</title>");
    if (a === "gateway") return new Response("<html>", { status: 504 });
    return Response.json(a ?? { status: "sent" });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function setup(on = true) {
  const pub = convexTest(schema, modules);
  const me = pub.withIdentity({ email: "owner@ivula.test", emailVerified: true });
  await me.mutation(api.autopilot.register, { site: "https://site.test" });
  await me.mutation(api.autopilot.configure, { on, places: [place], types: [], template, perDay: 48 });
  return {
    pub, me,
    /** Half an hour later: with 48 a day, one email is due each time. */
    tick: async (minutes = 30) => { vi.setSystemTime(Date.now() + minutes * 60_000); await pub.action(internal.autopilot.tick, {}); },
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
  await expect(pub.mutation(api.autopilot.configure, { on: true, places: [place], types: [], template, perDay: 48 })).rejects.toThrow("access");
});

it("finds, then emails one at a time, spread over the day", async () => {
  const { tick, rows, status } = await setup();
  answers = [find(8)];
  await tick(); await tick(); await tick(5); await tick(5); await tick(25); // too soon, too soon, due
  expect(asked.map((a) => a.do)).toEqual(["find", "send", "send"]);
  expect((await rows()).filter((r) => r.status === "contacted")).toHaveLength(2);
  expect(await status()).toMatchObject({ sent: 2, limit: 48, waiting: 6 });
});

it("doesn't wait half an hour after an email that failed", async () => {
  const { tick, status } = await setup();
  answers = [find(3), { status: "failed", error: "535 bad login", stop: true }, { status: "website", error: "joe.test" }, { status: "sent" }];
  await tick(); await tick(); await tick(5); await tick(5); await tick(5);
  expect(asked.map((a) => a.do)).toEqual(["find", "send", "send", "send"]);
  expect((await status()).sent).toBe(1);
});

it("moves on to another city by itself", async () => {
  const { tick, status } = await setup();
  answers = [find(0), { place: { ...place, label: "Macon, GA" } }, find(1)];
  await tick(); await tick(); await tick(); await tick();
  expect(asked.map((a) => a.do)).toEqual(["find", "place", "find", "send"]);
  expect(asked[1].skip).toEqual(["Chattanooga, TN"]);
  expect((await status()).row).toMatchObject({ on: true, note: "Emailed Joe 1." });
});

it("only vouches for requests it is waiting on", async () => {
  const { pub } = await setup();
  expect(await pub.query(api.autopilot.genuine, { token: "x" })).toBe(false);
  await pub.mutation(internal.autopilot.open, { token: "abc" });
  expect(await pub.query(api.autopilot.genuine, { token: "abc" })).toBe(true);
  await pub.mutation(internal.autopilot.close, { token: "abc" });
  expect(await pub.query(api.autopilot.genuine, { token: "abc" })).toBe(false);
  await expect(pub.mutation(api.autopilot.register, { site: "https://evil.test" })).rejects.toThrow("access");
});

it("skips a business that has a website, without using up the limit", async () => {
  const { tick, rows, status } = await setup();
  answers = [find(1), { status: "website", error: "joe.test" }];
  await tick(); await tick();
  expect((await rows())[0]).toMatchObject({ status: "not_interested", notes: "Already has a website: joe.test" });
  expect((await status()).sent).toBe(0);
});

it("never repeats an email that may have been sent, and recovers by itself", async () => {
  const { tick, status, settle } = await setup();
  answers = [find(6), "down", "gateway", { status: "failed", error: "535 bad login", stop: true }];
  for (let i = 0; i < 4; i++) await tick();
  await tick(20); // waits an hour after 3 problems
  expect(asked.filter((a) => a.do === "send").map((a) => a.lead.name)).toEqual(["Joe 1", "Joe 2", "Joe 3"]);
  expect(await status()).toMatchObject({ waiting: 4, row: { on: true, failures: 3 } }); // Joe 3 certainly wasn't emailed
  await tick(45);
  expect((await status()).row).toMatchObject({ on: true, failures: 0, note: expect.stringContaining("Emailed") });
  await settle();
  expect(asked.filter((a) => a.do === "tell").map((a) => a.subject)).toEqual(["Your website outreach has a problem"]);
});

it("asks again when the host's bot check answers, without losing the business", async () => {
  const { tick, rows, status } = await setup();
  answers = [find(2), "botcheck", "botcheck", { status: "sent" }, ...Array(6).fill("botcheck")];
  const run = async () => { const t = tick(); await vi.advanceTimersByTimeAsync(40_000); await t; };
  await run(); await run();
  expect((await rows())[0].status).toBe("contacted");
  await run();
  expect(await status()).toMatchObject({ sent: 1, waiting: 1, row: { on: true, failures: 1, note: expect.stringContaining("bot check") } });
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
