import { guarded } from "@/lib/guard";
import { readSearch } from "@/lib/request";
import { cachedSearch } from "@/lib/search-cache";

export const maxDuration = 300;
const PREVIEW = 500;

export const POST = guarded(async (req) => {
  const { leads, stats } = await cachedSearch(readSearch(await req.json()));
  return Response.json({ total: leads.length, leads: leads.slice(0, PREVIEW), stats });
});
