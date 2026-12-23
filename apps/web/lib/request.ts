import { BUSINESS_TYPES, STATES, STATUSES, type Area, type Options, type SavedLead, type Status } from "@finder/core";
import { BadRequest } from "./guard";

const number = (x: unknown, min: number, max: number) => {
  const n = Number(x);
  if (x === null || x === "" || !Number.isFinite(n) || n < min || n > max) throw new BadRequest("Pick a city from the list, or a state.");
  return n;
};

export type SearchBody = { area: Area; options: Options; label: string };

/** Check what the browser sent before using it. */
export function readSearch(body: unknown): SearchBody {
  const b = (body ?? {}) as { area?: Record<string, unknown>; options?: Partial<Options>; label?: unknown };
  const a = b.area ?? {};
  let area: Area;
  if (typeof a.state === "string") {
    if (!Object.hasOwn(STATES, a.state)) throw new BadRequest("Pick a state.");
    area = { state: a.state };
  } else {
    area = { lat: number(a.lat, -90, 90), lon: number(a.lon, -180, 180), radius: number(a.radius, 1, 100) };
  }
  const types = Array.isArray(b.options?.types) ? b.options.types.filter((t) => Object.hasOwn(BUSINESS_TYPES, t)) : [];
  return {
    area, label: String(b.label ?? "leads").slice(0, 80),
    options: { types, needPhone: Boolean(b.options?.needPhone), needEmail: Boolean(b.options?.needEmail) },
  };
}

/** Leads sent back by the browser, for exporting the saved list. */
export function readLeads(list: unknown, max: number): SavedLead[] {
  if (!Array.isArray(list) || list.length > max) throw new BadRequest(`Send at most ${max} leads.`);
  return list.map((raw) => {
    const x = (raw ?? {}) as Record<string, unknown>;
    const s = (k: string) => (typeof x[k] === "string" ? x[k] : "");
    return {
      id: s("id"), name: s("name"), category: s("category"), phone: s("phone"), email: s("email"), social: s("social"),
      address: s("address"), city: s("city"), state: s("state"), zip: s("zip"), confidence: Number(x.confidence) || 0,
      status: (Object.hasOwn(STATUSES, s("status")) ? s("status") : "new") as Status, notes: s("notes"),
    };
  });
}
