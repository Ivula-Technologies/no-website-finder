import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { checkLead, findLeads, matches, nextCity, ownSite, suggestCities, toText, toXlsx, type Place } from "../src/server";

process.env.CITIES_FILE = new URL("../../../apps/web/data/cities.json.gz", import.meta.url).pathname;
const all = { types: [], needPhone: true, needEmail: false };

let id = 0;
function place(o: { name?: string; phone?: string; site?: string; email?: string; cat?: string[]; street?: string } & Partial<Place> = {}): Place {
  const { name = "Joe's Plumbing", phone = "+14235550101", site, email, cat = ["services_and_business", "home_service", "plumbing"], street = "1 Main St", ...rest } = o;
  return {
    id: String(id++), names: { primary: name }, bbox: { xmin: -85.3, ymin: 35 }, phones: phone ? [phone] : null,
    websites: site === undefined ? null : [site], emails: email ? [email] : null, confidence: 0.9, operating_status: "open",
    taxonomy: { hierarchy: cat }, addresses: [{ freeform: street, locality: "Chattanooga", region: "US-TN", postcode: "37402-1234", country: "US" }], ...rest,
  };
}
const names = async (places: Place[], o = all) => (await findLeads(places, o)).leads.map((l) => l.name);

describe("finding leads", () => {
  it("reads a business", async () => {
    const { leads: [l] } = await findLeads([place({ email: "Joe@Gmail.com" })], all);
    expect(l).toMatchObject({ phone: "(423) 555-0101", email: "joe@gmail.com", zip: "37402", state: "TN", category: "Plumbing" });
  });
  it.each<[string, Parameters<typeof place>[0]]>([
    ["has a website", { site: "https://joes.com" }], ["has its own email domain", { email: "joe@joes.com" }],
    ["is closed", { operating_status: "permanently_closed" }], ["is doubtful", { confidence: 0.2 }], ["has no phone", { phone: "" }],
    ["is a chain", { name: "Subway #12" }], ["is a brand", { brand: { wikidata: "Q1" } }], ["is a church", { cat: ["place_of_worship"] }],
  ])("leaves out one that %s", async (_, o) => expect(await names([place(o)])).toEqual([]));
  it.each(["https://www.facebook.com/joe", "https://m.facebook.com/joe", "linktr.ee/joe"])("treats %s as a profile, not a website", async (site) => {
    const { leads: [l] } = await findLeads([place({ site })], all);
    expect(l.social).toBe(site);
  });
  it("is not fooled by lookalike or empty addresses", () => {
    expect(ownSite(["https://notfacebook.com"])).toBeTruthy();
    expect(ownSite(["", "https://"])).toBeUndefined();
  });
  it("uses other listings of the same business", async () => {
    expect(await names([place(), place({ name: "Joe Co", site: "https://joes.com" })])).toEqual([]);
    expect(await names([place(), place({ phone: "+14235550199", site: "https://joes.com" })])).toEqual([]);
  });
  it("merges duplicates and drops local chains", async () => {
    const { leads } = await findLeads([place(), place({ name: "Joes Plumbing LLC", email: "joe@gmail.com" })], all);
    expect(leads).toHaveLength(1);
    expect(leads[0].email).toBe("joe@gmail.com");
    expect(await names([1, 2, 3, 4].map((i) => place({ name: "Golden", phone: `+1423555020${i}`, street: `${i} A St` })))).toEqual([]);
  });
  it("filters by type and email", async () => {
    expect(await names([place()], { ...all, types: ["Pet services"] })).toEqual([]);
    expect(await names([place()], { ...all, types: ["Home services & contractors"] })).toHaveLength(1);
    expect(await names([place()], { ...all, needEmail: true })).toEqual([]);
  });
});

describe("exports", () => {
  it("never lets a business name run as a formula", async () => {
    const { leads } = await findLeads([place({ name: '=HYPERLINK("http://x","<b>&")' })], all);
    const sheet = strFromU8(unzipSync(toXlsx(leads))["xl/worksheets/sheet1.xml"]);
    expect(sheet).toContain('t="inlineStr"><is><t>=HYPERLINK(&quot;http://x&quot;,&quot;&lt;b&gt;&amp;&quot;)</t>');
    expect(sheet).not.toContain("<f>");
    expect(toText(leads, "\t").split("\n")[1]).toMatch(/^"'=HYPERLINK/);
  });
});

describe("website check", () => {
  const lead = { name: "Joe's Plumbing LLC", phone: "(423) 555-0101", city: "Chattanooga" };
  it("needs their phone, or their name and city", async () => {
    expect(matches('<a href="tel:+14235550101">Call</a>', lead)).toBe(true);
    expect(matches("Joe's Plumbing, serving Chattanooga", lead)).toBe(true);
    expect(matches("joesplumbing.com is for sale! 800-555-1212", lead)).toBe(false);
    expect(await checkLead(lead, async (d) => (d === "joesplumbing.com" ? "Call 423.555.0101" : null))).toBe("joesplumbing.com");
    expect(await checkLead(lead, async () => null)).toBeNull();
  });
});

it("suggests cities, biggest first", async () => {
  expect((await suggestCities("chattanoo"))[0]).toMatchObject({ name: "Chattanooga", state: "TN" });
  expect((await suggestCities("portland, me"))[0].state).toBe("ME");
  expect(await suggestCities("x")).toEqual([]);
  const first = (await nextCity([]))!.label;
  expect((await nextCity([first]))!.label).not.toBe(first);
});
