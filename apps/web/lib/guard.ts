import { api } from "@convex/_generated/api";
import { FinderError } from "@finder/core/server";
import { fetchQuery } from "convex/nextjs";
import { CONVEX_URL, MODE } from "./env";

const deny = (error: string, status: number) => Response.json({ error }, { status });

/** The browser's sign-in token, which Convex checks. No secret key is needed here. */
export const signInToken = (req: Request) => req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

async function denied(req: Request): Promise<Response | null> {
  if (MODE === "local") return null;
  if (MODE === "locked") return deny("This site isn't set up yet.", 503);
  const token = signInToken(req);
  if (!token) return deny("Please refresh the page and sign in again.", 401);
  try {
    return (await fetchQuery(api.access.mine, {}, { url: CONVEX_URL, token })) ? null : deny("This account doesn't have access.", 403);
  } catch (e) {
    console.error("Access check:", e);
    const expired = /auth|token|jwt|expired/i.test((e as Error).message);
    return expired ? deny("Please refresh the page and sign in again.", 401) : deny("The app can't reach its database right now. Please try again.", 502);
  }
}

/** Wraps every API route, so none can be reached without access. */
export function guarded<Args extends unknown[]>(handler: (req: Request, ...args: Args) => Promise<Response>) {
  return async (req: Request, ...args: Args) => {
    const no = await denied(req);
    if (no) return no;
    try {
      return await handler(req, ...args);
    } catch (e) {
      if (e instanceof FinderError) return deny(e.message, 502);
      if (e instanceof BadRequest || e instanceof SyntaxError) return deny(e.message || "Bad request", 400);
      console.error(e);
      return deny("Something went wrong. Please try again.", 500);
    }
  };
}

export class BadRequest extends Error {}
