import { currentUser } from "@clerk/nextjs/server";
import { FinderError } from "@finder/core/server";
import { MODE } from "./env";

const deny = (error: string, status: number) => Response.json({ error }, { status });

/** Same rule as convex/access.ts: a verified email that is listed in ALLOWED_EMAILS. */
async function denied(): Promise<Response | null> {
  if (MODE === "local") return null;
  if (MODE === "locked") return deny("This site isn't set up yet.", 503);
  const user = await currentUser();
  if (!user) return deny("Please sign in again.", 401);
  const email = user.primaryEmailAddress;
  const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return email?.verification?.status === "verified" && allowed.includes(email.emailAddress.toLowerCase())
    ? null : deny("This account doesn't have access.", 403);
}

/** Wraps every API route, so none can be reached without access. */
export function guarded<Args extends unknown[]>(handler: (req: Request, ...args: Args) => Promise<Response>) {
  return async (req: Request, ...args: Args) => {
    const no = await denied();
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
