export const CONVEX_URL = process.env.NEXT_PUBLIC_CONVEX_URL;
export const CLERK_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

/**
 * live:   Clerk and Convex are set up.
 * local:  `npm run dev` with no keys. No sign-in, and saved leads stay in this browser.
 * locked: a deployed site that isn't set up yet. It must never be open to the public.
 */
export const MODE: "live" | "local" | "locked" =
  CONVEX_URL && CLERK_KEY ? "live" : process.env.NODE_ENV === "development" ? "local" : "locked";
