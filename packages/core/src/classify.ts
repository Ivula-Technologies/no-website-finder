import { BUSINESS_TYPES, CHAINS, EXCLUDED, PERSONAL_EMAIL, PROFILE_HOSTS } from "./lists";
import type { Lead, Options, Stats } from "./types";

type List = (string | null)[] | null | undefined;
/** A row of the Overture places dataset, with only the columns we read. */
export type Place = {
  id: string;
  names: { primary: string | null } | null;
  bbox: { xmin: number; ymin: number };
  websites?: List;
  emails?: List;
  socials?: List;
  phones?: List;
  brand?: { wikidata?: string | null; names?: { primary?: string | null } | null } | null;
  addresses?: ({ freeform?: string | null; locality?: string | null; postcode?: string | null; region?: string | null; country?: string | null } | null)[] | null;
  confidence?: number | null;
  operating_status?: string | null;
  taxonomy?: { hierarchy?: List } | null;
};

const excluded = new Set(EXCLUDED);
const personal = new Set(PERSONAL_EMAIL);
const MIN_CONFIDENCE = 0.5;

const strings = (list: List) => (list ?? []).filter((s): s is string => Boolean(s));

export function digits(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
}
export function formatPhone(d: string) {
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}
export const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function host(url: string) {
  return url.trim().toLowerCase().replace(/^(https?:)?\/*/, "").split(/[/?:#]/)[0].replace(/^www\./, "");
}
const isProfile = (url: string) => {
  const h = host(url);
  return PROFILE_HOSTS.some((p) => h === p || h.endsWith("." + p));
};
export const ownSite = (websites: List) => strings(websites).find((w) => host(w).includes(".") && !isProfile(w));

export function address(p: Place) {
  const a = p.addresses?.[0];
  if (!a) return { us: true, street: "", city: "", state: "", zip: "" };
  if (a.country && a.country !== "US") return { us: false, street: "", city: "", state: "", zip: "" };
  return {
    us: true, street: a.freeform ?? "", city: a.locality ?? "",
    state: (a.region ?? "").slice(-2).toUpperCase(), zip: (a.postcode ?? "").slice(0, 5),
  };
}

/** Turn raw places into leads: small businesses with no website of their own. */
export async function findLeads(places: Iterable<Place> | AsyncIterable<Place>, options: Options) {
  const wanted = options.types.length ? new Set(options.types.flatMap((t) => BUSINESS_TYPES[t] ?? [])) : null;
  const stats: Stats = {
    scanned: 0, noWebsite: 0, notBusiness: 0, otherType: 0, closedOrDoubtful: 0,
    chain: 0, hasSiteElsewhere: 0, noContact: 0, duplicate: 0,
  };
  const sitePhones = new Set<string>();
  const siteNames = new Set<string>();
  const nameAddresses = new Map<string, Set<string>>();
  const candidates: { name: string; k: string; p: Place }[] = [];

  for await (const p of places) {
    stats.scanned++;
    const name = (p.names?.primary ?? "").trim();
    if (!name) continue;
    const k = key(name) || name.toLowerCase();
    const a = address(p);
    // Four different addresses already mean a chain, so there is no need to keep more.
    const seen = nameAddresses.get(k);
    if (!seen) nameAddresses.set(k, new Set([`${a.street}|${a.city}`]));
    else if (seen.size < 4) seen.add(`${a.street}|${a.city}`);

    if (ownSite(p.websites)) {
      for (const phone of strings(p.phones)) sitePhones.add(digits(phone));
      siteNames.add(k);
      continue;
    }
    stats.noWebsite++;
    const levels = strings(p.taxonomy?.hierarchy);
    if (!levels.length || levels.some((l) => excluded.has(l))) stats.notBusiness++;
    else if (wanted && !levels.some((l) => wanted.has(l))) stats.otherType++;
    else if ((p.operating_status ?? "open") !== "open" || (p.confidence ?? 0) < MIN_CONFIDENCE) stats.closedOrDoubtful++;
    else candidates.push({ name, k, p });
  }
  sitePhones.delete("");

  const leads: Lead[] = [];
  const seen = new Map<string, Lead>();
  for (const { name, k, p } of candidates) {
    if (p.brand?.wikidata || p.brand?.names?.primary || nameAddresses.get(k)!.size >= 4 || CHAINS.some((c) => k.startsWith(c))) {
      stats.chain++;
      continue;
    }
    const phones = [...new Set(strings(p.phones).map(digits).filter(Boolean))];
    const emails = [...new Set(strings(p.emails).filter((e) => e.includes("@")).map((e) => e.trim().toLowerCase()))];
    // The same business listed again with a site, or an email on its own domain.
    if (siteNames.has(k) || phones.some((d) => sitePhones.has(d)) || emails.some((e) => !personal.has(e.split("@").pop()!))) {
      stats.hasSiteElsewhere++;
      continue;
    }
    if ((options.needPhone && !phones.length) || (options.needEmail && !emails.length)) {
      stats.noContact++;
      continue;
    }
    const a = address(p);
    const category = strings(p.taxonomy?.hierarchy).pop()!.replaceAll("_", " ");
    const lead: Lead = {
      id: p.id, name, category: category[0].toUpperCase() + category.slice(1),
      phone: phones.map(formatPhone).join(", "), email: emails.join(", "),
      social: [...strings(p.websites).filter(isProfile), ...strings(p.socials)][0] ?? "",
      address: a.street, city: a.city, state: a.state, zip: a.zip,
      confidence: Math.round((p.confidence ?? 0) * 100) / 100,
    };
    const keys = [...phones, `${k}|${a.city.toLowerCase()}`];
    const twin = keys.map((x) => seen.get(x)).find(Boolean);
    if (twin) {
      for (const f of ["email", "social", "address", "zip", "phone"] as const) twin[f] ||= lead[f];
      stats.duplicate++;
      continue;
    }
    for (const x of keys) seen.set(x, lead);
    leads.push(lead);
  }
  const both = (l: Lead) => Number(Boolean(l.phone && l.email));
  leads.sort((x, y) => both(y) - both(x) || y.confidence - x.confidence || x.name.localeCompare(y.name));
  return { leads, stats };
}
