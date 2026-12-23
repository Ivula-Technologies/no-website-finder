/** One business in the results, in the shape shown, saved and exported. */
export type Lead = {
  id: string;
  name: string;
  category: string;
  phone: string;
  email: string;
  social: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  confidence: number;
};

/** What is counted while filtering, so the page can explain the result. */
export type Stats = Record<
  "scanned" | "noWebsite" | "notBusiness" | "otherType" | "closedOrDoubtful" | "chain" | "hasSiteElsewhere" | "noContact" | "duplicate",
  number
>;

export type Options = { types: string[]; needPhone: boolean; needEmail: boolean };
export type Area = { state: string } | { lat: number; lon: number; radius: number };
export type City = { name: string; state: string; county: string; lat: number; lon: number };

export const STATUSES = {
  new: "To contact",
  contacted: "Contacted",
  interested: "Interested",
  won: "Won",
  not_interested: "Not interested",
} as const;
export type Status = keyof typeof STATUSES;
export type SavedLead = Lead & { status: Status; notes: string; slug?: string; emailedAt?: number; optedOut?: boolean; interest?: Interest };
/** What a business sent with "I like it". */
export type Interest = { name: string; contact: string; message: string; at: number };

export const webStatus = (l: Pick<Lead, "social">) => (l.social ? "Social page only" : "None found");
export const googleUrl = (l: Pick<Lead, "name" | "city" | "state">) =>
  "https://www.google.com/search?q=" + encodeURIComponent(`${l.name} ${l.city} ${l.state}`);
