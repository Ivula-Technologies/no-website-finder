import { suggestCities } from "@finder/core/server";
import { guarded } from "@/lib/guard";

export const GET = guarded(async (req) =>
  Response.json(await suggestCities(new URL(req.url).searchParams.get("q") ?? "")));
