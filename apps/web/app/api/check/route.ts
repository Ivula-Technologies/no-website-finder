import { checkLead, fetchHome } from "@finder/core/server";
import { guarded } from "@/lib/guard";
import { readLeads } from "@/lib/request";

export const maxDuration = 120;

/** For a batch of leads, find those that turn out to have a website: { leadId: domain }. */
export const POST = guarded(async (req) => {
  const body = await req.json();
  if (body.first && !(await fetchHome("example.com"))) {
    return Response.json({ error: "The app can't open websites right now, so nothing was checked." }, { status: 502 });
  }
  const leads = readLeads(body.leads, 20);
  const found = await Promise.all(leads.map(async (l) => [l.id, await checkLead(l)] as const));
  return Response.json({ found: Object.fromEntries(found.filter(([, domain]) => domain)) });
});
