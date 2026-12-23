import type { QueryCtx } from "./_generated/server";
import { query } from "./_generated/server";

/**
 * The app is private. Signing in is not enough: the email must be listed in ALLOWED_EMAILS
 * (comma separated, in the Convex dashboard). If that is empty, nobody gets in.
 */
async function allowedEmail(ctx: Pick<QueryCtx, "auth">): Promise<string | null> {
  const identity = await ctx.auth.getUserIdentity();
  const email = identity?.email?.trim().toLowerCase();
  if (!email || identity?.emailVerified !== true) return null;
  const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email) ? email : null;
}

export async function requireAccess(ctx: Pick<QueryCtx, "auth">) {
  const email = await allowedEmail(ctx);
  if (!email) throw new Error("This account doesn't have access");
  return email;
}

export const mine = query({ args: {}, handler: async (ctx) => Boolean(await allowedEmail(ctx)) });
