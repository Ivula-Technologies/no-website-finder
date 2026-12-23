/** Whole-state Excel files on your own computer: npm run state -- TN GA   (or ALL, and --email) */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { STATES } from "../src/index";
import { search, toXlsx } from "../src/server";

const root = path.join(import.meta.dirname, "../../..");
process.env.CITIES_FILE ??= path.join(root, "apps/web/data/cities.json.gz");
process.env.MAX_PLACES ??= "0"; // no limit here

const args = process.argv.slice(2).map((a) => a.toUpperCase());
const needEmail = args.includes("--EMAIL");
const states = args.includes("ALL") ? Object.keys(STATES) : args.filter((a) => a !== "--EMAIL");
if (!states.length || states.some((s) => !STATES[s])) {
  console.error("Usage: npm run state -- TN GA [--email]   or: npm run state -- ALL");
  process.exit(1);
}
await mkdir(path.join(root, "exports"), { recursive: true });
for (const state of states) {
  const { leads, stats } = await search({ state }, { types: [], needPhone: true, needEmail });
  const file = path.join(root, "exports", `no-website-leads-${state}.xlsx`);
  await writeFile(file, toXlsx(leads));
  console.log(`${state}: ${leads.length.toLocaleString()} leads from ${stats.scanned.toLocaleString()} places -> ${file}`);
}
