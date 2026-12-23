import { expect, it } from "vitest";
import { buildEmail, DEFAULT_TEMPLATE, designFor, templateProblem } from "../src/index";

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
  expect(designFor(lead).headline).toBe("Plumbing help in Chattanooga");
  expect(designFor({ ...lead, category: "Mexican restaurant" }).layout).toBe("warm");
  expect(designFor({ name: "X", category: "", city: "" }).headline).toBe("Here to help");
  expect(designFor({ name: "X", category: "Auto repair", city: "" }).headline).toBe("Keeping you on the road");
  expect(designFor({ ...lead, category: "Carpet store" }).headline).toBe("Come in and look around");
  for (const category of ["Barber", "Coffee shop", "Car wash", "Pet groomer", "Landscaping"]) expect(JSON.stringify(designFor({ ...lead, category }))).not.toContain("{city}");
});
