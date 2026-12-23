import type { Lead } from "./types";

/**
 * A first website design for a business, made only from its public listing. The words are general to
 * the trade and shown as sample text: never add facts, reviews or claims we can't know.
 */
export type Design = {
  layout: "bold" | "warm" | "calm";
  /** page background, text, main colour, text on the main colour, tinted panel */
  colors: { bg: string; ink: string; main: string; onMain: string; soft: string };
  headline: string;
  intro: string;
  offerTitle: string;
  offers: string[];
  action: string;
};
type Business = Pick<Lead, "name" | "category" | "city">;

const P = {
  navy: { bg: "#ffffff", ink: "#10203a", main: "#12305c", onMain: "#ffffff", soft: "#ffc940" },
  brick: { bg: "#fffdfa", ink: "#2a1713", main: "#a5341d", onMain: "#ffffff", soft: "#f6dfd2" },
  pine: { bg: "#fbfcf8", ink: "#17261d", main: "#1f4d36", onMain: "#ffffff", soft: "#dfead6" },
  coal: { bg: "#ffffff", ink: "#1a1b1e", main: "#1f2126", onMain: "#ffffff", soft: "#ff7a2f" },
  plum: { bg: "#fffcfd", ink: "#331b2b", main: "#6d2c52", onMain: "#ffffff", soft: "#f4dde6" },
  clay: { bg: "#fdfaf6", ink: "#35251c", main: "#8a4b2d", onMain: "#ffffff", soft: "#efdfcf" },
  sea: { bg: "#fafdfd", ink: "#12292e", main: "#0f5b66", onMain: "#ffffff", soft: "#d5ebec" },
  dusk: { bg: "#fcfcff", ink: "#1f2140", main: "#383c8a", onMain: "#ffffff", soft: "#e1e3f7" },
} as const;

type Theme = Omit<Design, "colors" | "headline"> & { match: RegExp; colors: (keyof typeof P)[]; headline: string };

// The first match wins. {city} becomes " in Chattanooga", or nothing.
const THEMES: Theme[] = [
  { match: /plumb|septic|drain/, layout: "bold", colors: ["navy", "coal"], headline: "Plumbing help{city}", intro: "Leaks, clogs and new fixtures. Call and tell us what's going on.", offerTitle: "What we do", offers: ["Leaks and repairs", "Drains and clogs", "Water heaters", "Faucets and fixtures", "Pipes and remodels"], action: "Call now" },
  { match: /electric/, layout: "bold", colors: ["coal", "navy"], headline: "Electrical work{city}", intro: "From a dead outlet to a new panel. Call and tell us what you need.", offerTitle: "What we do", offers: ["Repairs and troubleshooting", "Outlets and switches", "Lighting", "Panels and wiring", "Fans and appliances"], action: "Call now" },
  { match: /hvac|heating|air condition|refrigerat/, layout: "bold", colors: ["navy", "coal"], headline: "Heating and cooling{city}", intro: "Too hot, too cold or time for a new system? Give us a call.", offerTitle: "What we do", offers: ["Air conditioning repair", "Heating repair", "New systems", "Seasonal tune-ups", "Vents and ducts"], action: "Call now" },
  { match: /roof|gutter|siding/, layout: "bold", colors: ["coal", "navy"], headline: "Roofing{city}", intro: "Repairs, replacements and storm damage. Ask us to take a look.", offerTitle: "What we do", offers: ["Roof repairs", "Roof replacement", "Storm damage", "Gutters", "Inspections"], action: "Ask for a quote" },
  { match: /landscap|lawn|tree|garden|nursery|florist|flower/, layout: "warm", colors: ["pine"], headline: "Greener spaces{city}", intro: "For yards, gardens and everything that grows in them.", offerTitle: "What we do", offers: ["Planting and design", "Seasonal care", "Clean-ups", "Advice for your space"], action: "Get in touch" },
  { match: /clean|janitor|maid|laundry|pressure wash/, layout: "calm", colors: ["sea", "dusk"], headline: "A cleaner place to come back to", intro: "Tell us about your space and how often you'd like it cleaned.", offerTitle: "How we can help", offers: ["Regular cleaning", "Deep cleaning", "Moving in or out", "Offices and shops"], action: "Ask for a quote" },
  { match: /tow(ing)?\b|tire|auto|car |vehicle|mechanic|motor|truck|transmission|collision/, layout: "bold", colors: ["coal", "navy"], headline: "Keeping{city} on the road", intro: "Tell us what your vehicle is doing, and we'll tell you what comes next.", offerTitle: "In the shop", offers: ["Diagnostics", "Brakes", "Engine and transmission", "Tires and wheels", "Oil and routine service"], action: "Call the shop" },
  { match: /barber/, layout: "bold", colors: ["coal"], headline: "Fresh cuts{city}", intro: "Call ahead or stop by for your next cut.", offerTitle: "On the menu", offers: ["Haircuts", "Fades", "Beard trims", "Hot towel shaves", "Kids' cuts"], action: "Book a cut" },
  { match: /hair|nail|salon|spa|beauty|massage|lash|brow|skin|tattoo|tanning|wellness/, layout: "calm", colors: ["plum", "clay"], headline: "Time for yourself{city}", intro: "Take a break from the day. Call to find a time that suits you.", offerTitle: "Treatments", offers: ["Classic services", "Special occasions", "Care and maintenance", "Gift cards"], action: "Book a visit" },
  { match: /bak|dessert|ice cream|cake|donut|candy/, layout: "warm", colors: ["clay", "plum"], headline: "Something sweet{city}", intro: "Stop in for a treat, or ask about an order for your next celebration.", offerTitle: "From the counter", offers: ["Fresh today", "Cakes to order", "Pastries and treats", "Coffee and drinks"], action: "Place an order" },
  { match: /coffee|cafe|café|tea /, layout: "warm", colors: ["clay", "pine"], headline: "Your next cup is waiting", intro: "Come in, sit down and stay a while.", offerTitle: "On the menu", offers: ["Coffee and espresso", "Tea and cold drinks", "Breakfast", "Something sweet"], action: "Come and see us" },
  { match: /restaurant|food|bar\b|grill|pizza|diner|cater|barbecue|bbq|taco|sushi|sandwich|pub|brewery|eatery|deli/, layout: "warm", colors: ["brick", "pine"], headline: "Pull up a chair", intro: "Good food and good company{city}. Come hungry.", offerTitle: "On the menu", offers: ["Starters", "House favorites", "Sides", "Desserts", "Drinks"], action: "Call to order" },
  { match: /dent|health|medical|clinic|doctor|chiropr|therap|counsel|optom|pharm|physician|nurs/, layout: "calm", colors: ["sea", "dusk"], headline: "Care close to home{city}", intro: "New and returning patients can call to arrange a visit.", offerTitle: "How we can help", offers: ["New patients", "Appointments", "Follow-up visits", "Questions about your care"], action: "Arrange a visit" },
  { match: /law|legal|attorney|account|tax\b|insur|financ|bookkeep|notary|loan|mortgage/, layout: "calm", colors: ["dusk", "pine"], headline: "Clear answers when it matters", intro: "Talk to someone{city} about where you stand and what to do next.", offerTitle: "How we can help", offers: ["First conversation", "For individuals", "For businesses", "Paperwork and filings"], action: "Arrange a call" },
  { match: /real estate|property|apartment|realt/, layout: "calm", colors: ["pine", "dusk"], headline: "Find your place{city}", intro: "Buying, selling or renting? Start with a conversation.", offerTitle: "How we can help", offers: ["Buying", "Selling", "Renting", "Managing a property"], action: "Get in touch" },
  { match: /pet|dog|cat |animal|veterin|groom|kennel/, layout: "calm", colors: ["sea", "clay"], headline: "Good hands for good pets", intro: "Tell us about your pet, and we'll find a time{city}.", offerTitle: "For your pet", offers: ["Grooming", "Day visits", "Overnight stays", "Special care"], action: "Book for your pet" },
  { match: /gym|fitness|yoga|martial|dance|sport|pilates|boxing/, layout: "bold", colors: ["coal", "navy"], headline: "Show up. Get stronger.", intro: "Whatever your starting point, there's a place for you{city}.", offerTitle: "Train with us", offers: ["Classes", "One-to-one training", "Open sessions", "Beginners"], action: "Try a session" },
  { match: /child|day ?care|preschool|tutor|school|lesson|music/, layout: "calm", colors: ["dusk", "sea"], headline: "Room to learn and grow", intro: "Come and meet us{city}, and see if it's the right fit.", offerTitle: "What we offer", offers: ["Getting started", "Weekday programs", "One-to-one help", "Visits for families"], action: "Arrange a visit" },
  { match: /event|party|wedding|venue|photo|dj\b/, layout: "warm", colors: ["plum", "clay"], headline: "Days worth remembering", intro: "Tell us what you're planning{city}, and when.", offerTitle: "We're here for", offers: ["Weddings", "Birthdays", "Family gatherings", "Company events"], action: "Check a date" },
  { match: /hotel|motel|lodg|inn\b|bed and|cabin|campground|resort/, layout: "warm", colors: ["pine", "clay"], headline: "Stay a little longer{city}", intro: "Call to ask about rooms and dates.", offerTitle: "Your stay", offers: ["Rooms", "Longer stays", "Groups", "Things to do nearby"], action: "Ask about dates" },
  { match: /farm|agricult|ranch|orchard|feed/, layout: "warm", colors: ["pine", "clay"], headline: "Grown close to home", intro: "Find out what's in season and how to buy from us{city}.", offerTitle: "From the farm", offers: ["In season now", "Orders", "Visits", "For businesses"], action: "Get in touch" },
  { match: /contract|construct|build|remodel|paint|floor|carpent|concrete|fenc|handyman|home service|weld|mason|cabinet|window|door|repair|pest|mov(er|ing)|upholster|furniture|install/, layout: "bold", colors: ["coal", "navy"], headline: "Work you can see{city}", intro: "Tell us about the job, big or small, and we'll talk it through.", offerTitle: "What we do", offers: ["Repairs", "New projects", "Upgrades and finishing", "Advice and quotes"], action: "Ask for a quote" },
  { match: /shop|store|boutique|market|retail|cloth|jewel|antique|gift|suppl|dealer/, layout: "warm", colors: ["brick", "clay", "pine"], headline: "Come in and look around", intro: "A local shop{city} that's worth the stop.", offerTitle: "In the shop", offers: ["New in", "Customer favorites", "Gifts", "Special orders"], action: "Call the shop" },
];
const ANY: Theme = { match: /./, layout: "calm", colors: ["sea", "pine", "dusk"], headline: "Here to help{city}", intro: "Get in touch and tell us what you need.", offerTitle: "How we can help", offers: ["What we do", "How it works", "Prices and quotes", "Questions"], action: "Get in touch" };

// "pet" should match "Pet groomer" but not "Carpet store".
const atWordStart = (r: RegExp) => new RegExp(`\\b(?:${r.source})`);

export function designFor(b: Business): Design {
  const { match: _, colors, ...theme } = THEMES.find((t) => atWordStart(t.match).test(`${b.category} `.toLowerCase())) ?? ANY;
  const city = b.city ? ` in ${b.city}` : "";
  // The same business always gets the same colours, and neighbours get different ones.
  const pick = [...b.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % colors.length;
  const headline = theme.headline === "Keeping{city} on the road"
    ? `Keeping ${b.city || "you"} on the road` : theme.headline.replace("{city}", city);
  return { ...theme, colors: P[colors[pick]], headline, intro: theme.intro.replace("{city}", city) };
}
