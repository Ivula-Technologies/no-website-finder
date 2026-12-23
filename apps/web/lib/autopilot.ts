import { timingSafeEqual } from "node:crypto";
import { MODE } from "./env";
import { missingSettings } from "./mail";

const secret = () => process.env.AUTOPILOT_SECRET?.trim() ?? "";
export const autopilotReady = () => MODE === "live" && secret().length >= 24 && !missingSettings().length;

/** Only our own Convex deployment knows the secret. */
export function fromConvex(req: Request) {
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret()}`);
  return secret().length >= 24 && given.length === wanted.length && timingSafeEqual(given, wanted);
}
