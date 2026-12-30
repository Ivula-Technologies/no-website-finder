import { expect, it } from "vitest";
import { buildEmail, DEFAULT_TEMPLATE, designFor, PALETTES, templateProblem } from "../src/index";

const lead = { name: `Joe's <b>Plumbing</b> & {link}`, category: "Plumbing", city: "Chattanooga" };
it("writes a complete, safe email", () => {
  const m = buildEmail({ template: DEFAULT_TEMPLATE, lead, link: "https://x.test/p/joe", stopLink: "https://x.test/u/joe", postalAddress: "1 Road, Town", sender: { name: "Ana Diaz", whatsapp: "15550100" } });
  for (const part of ["https://x.test/p/joe", "https://x.test/u/joe", "1 Road, Town", "advertisement", "captured your brand", "$799, with a $400 deposit", "\n\nAna Diaz\nIvula Technologies\nWhatsApp: +15550100"]) expect(m.text).toContain(part);
  expect(m.html).toContain("https://x.test/u/joe");
  expect(m.html).not.toContain("<b>");
  expect(m.subject).toBe("A website design for Joe's <b>Plumbing</b> & {link}");
});
it("needs the design link", () => {
  expect(templateProblem(DEFAULT_TEMPLATE)).toBeNull();
  expect(templateProblem({ subject: "Hi", message: "Hello" })).toContain("{link}");
});
it("fits the design to the trade", () => {
  const art = (category: string) => designFor({ ...lead, category }).art;
  expect(["Plumbing", "Mexican restaurant", "Barber", "Coffee shop", "Car wash", "Automotive repair", "Pet groomer", "Carpet store", "Hair supply store", "Bar and grill restaurant", "Barbecue restaurant", "Real estate agent", "Flowers and gifts store", "Second hand clothing store", "Smoothie juice bar"].map(art))
    .toEqual(["tap", "taco", "scissors", "cup", "bubbles", "car", "dog", "bag", "hair", "glass", "flame", "key", "flower", "chair", "cone"]);
  expect(designFor({ ...lead, category: "Auto repair" }).headline).toBe("Back on the road, Chattanooga.");
  expect(designFor({ name: "X", category: "", city: "" }).headline).toBe("Hello, friend.");
  // The same business always looks the same, and one trade isn't all alike.
  expect(designFor(lead)).toEqual(designFor(lead));
  expect(new Set(["A", "B", "C", "D", "E", "F"].map((name) => JSON.stringify(designFor({ ...lead, name })))).size).toBeGreaterThan(2);
  for (const category of ["Barber", "Coffee shop", "Car wash", "Pet groomer", "Landscaping"]) expect(JSON.stringify(designFor({ ...lead, category }))).not.toMatch(/\{(city|in)\}/);
});
it("keeps every palette readable", () => {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [name, c] of Object.entries(PALETTES)) {
    for (const [a, b] of [[c.ink, c.bg], [c.ink, c.soft], [c.onMain, c.main]]) expect(contrast(a, b), name).toBeGreaterThan(4.5);
    expect(contrast(c.pop, c.main), `${name} drawing`).toBeGreaterThan(2.4);
  }
});
