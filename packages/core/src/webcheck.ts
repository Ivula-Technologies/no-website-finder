import { digits, key } from "./classify";
import type { Lead } from "./types";

/** Looks for a website the dataset missed, by trying the obvious domain names. */
export type Fetcher = (domain: string) => Promise<string | null>;
type Checkable = Pick<Lead, "name" | "phone" | "city">;

const LEGAL = /\b(llc|inc|co|corp|ltd|pllc|the)\b\.?/g;
const MAX_BYTES = 400_000;

/** The homepage's HTML, or null if there is no working site. */
export const fetchHome: Fetcher = async (domain) => {
  for (const url of [`https://${domain}`, `http://${domain}`]) {
    try {
      const r = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; website-check/1.0)" },
        signal: AbortSignal.timeout(6000), cache: "no-store",
      });
      if (!r.ok || !r.body) continue;
      const chunks: Uint8Array[] = [];
      let size = 0;
      const reader = r.body.getReader();
      while (size < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      void reader.cancel().catch(() => {});
      return Buffer.concat(chunks).toString("utf8");
    } catch { /* DNS, TLS and timeouts all mean no usable site here */ }
  }
  return null;
};

export function guesses(lead: Checkable) {
  const name = lead.name.toLowerCase().replaceAll("&", " and ");
  const short = key(name.replace(LEGAL, " "));
  return [...new Set([short, key(name), short + key(lead.city)])]
    .filter((n) => n.length >= 4 && n.length <= 40).map((n) => `${n}.com`);
}

/** Only count a site as theirs if it shows their phone, or their name and city. */
export function matches(html: string, lead: Checkable) {
  const pageDigits = html.replace(/[\s().+-]/g, "").replace(/\D+/g, " ");
  if (lead.phone.split(",").map(digits).some((d) => d && pageDigits.includes(d))) return true;
  const flat = key(html.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/gi, " "));
  const name = key(lead.name.toLowerCase().replace(LEGAL, " "));
  return name.length >= 6 && Boolean(lead.city) && flat.includes(name) && flat.includes(key(lead.city));
}

export async function checkLead(lead: Checkable, fetcher: Fetcher = fetchHome) {
  for (const domain of guesses(lead)) {
    const html = await fetcher(domain);
    if (html && matches(html, lead)) return domain;
  }
  return null;
}
