/* eslint-disable */
/**
 * Generated utilities. `npx convex dev` regenerates this file; written by hand for the first commit.
 */
import type * as access from "../access.js";
import type * as autopilot from "../autopilot.js";
import type * as crons from "../crons.js";
import type * as leads from "../leads.js";
import type * as outreach from "../outreach.js";
import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  autopilot: typeof autopilot;
  crons: typeof crons;
  leads: typeof leads;
  outreach: typeof outreach;
}>;
export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
