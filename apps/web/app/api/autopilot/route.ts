import { buildEmail, templateProblem, type Lead, type Template } from "@finder/core";
import { checkLead, fetchHome } from "@finder/core/server";
import { nextCity } from "@finder/core/server";
import { api } from "@convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { CONVEX_URL, MODE } from "@/lib/env";
import { missingSettings, sender, sendMail, siteUrl } from "@/lib/mail";
import { readSearch } from "@/lib/request";
import { cachedSearch } from "@/lib/search-cache";

export const maxDuration = 300;
const BATCH = 25;

type Job = { token: string; owner: string } & (
  | { do: "place"; skip: string[] }
  | { do: "find"; place: { label: string; lat: number; lon: number; radius: number }; types: string[]; offset: number }
  | { do: "send"; lead: Pick<Lead, "name" | "city" | "category" | "phone" | "email"> & { slug: string }; template: Template }
  | { do: "tell"; subject: string; text: string; path: string }
);

/**
 * The website's half of the autopilot. Convex calls it (convex/autopilot.ts), and decides what to do.
 * An `error` in the answer promises that no email was sent.
 */
export async function POST(req: Request) {
  let sending = false;
  try {
    const job = (await req.json()) as Job;
    // Only a request that our own Convex made, and is still waiting on, gets any further.
    if (MODE !== "live" || typeof job.token !== "string" || !(await fetchQuery(api.autopilot.genuine, { token: job.token }, { url: CONVEX_URL }))) {
      return Response.json({ error: "Not allowed." }, { status: 401 });
    }
    if (job.do === "place") return Response.json({ place: await nextCity(job.skip) });
    if (job.do === "find") {
      await canOpenWebsites();
      const { leads } = await cachedSearch(readSearch({ area: job.place, label: job.place.label, options: { types: job.types, needEmail: true } }));
      const batch = leads.slice(job.offset, job.offset + BATCH);
      const sites = await Promise.all(batch.map((l) => checkLead(l)));
      const offset = job.offset + BATCH;
      return Response.json({ leads: batch.filter((_, i) => !sites[i]), offset, done: offset >= leads.length });
    }
    if (missingSettings().length) throw new Error(`These are missing in cPanel: ${missingSettings().join(", ")}.`);
    if (job.do === "send") {
      const problem = templateProblem(job.template);
      if (problem) throw new Error(problem);
      // It may have waited for weeks, so look once more.
      await canOpenWebsites();
      const website = await checkLead(job.lead);
      if (website) return Response.json({ status: "website", error: website });
      const { slug, email: to } = job.lead;
      const email = buildEmail({
        template: job.template, lead: job.lead, link: `${siteUrl()}/p/${slug}`, stopLink: `${siteUrl()}/u/${slug}`,
        postalAddress: process.env.OUTREACH_ADDRESS!.trim(), sender: sender(),
      });
      sending = true;
      return Response.json(await sendMail({ to, ...email, stopUrl: `${siteUrl()}/api/unsubscribe/${slug}` }));
    }
    if (job.do === "tell") {
      const text = `${job.text}\n\n${siteUrl()}${job.path}`;
      const html = `<div style="font:16px/1.5 Arial,sans-serif;white-space:pre-line">${text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)}</div>`;
      sending = true;
      return Response.json(await sendMail({ to: job.owner, subject: job.subject.replace(/\s+/g, " "), text, html }));
    }
    throw new Error("Unknown job.");
  } catch (e) {
    console.error("Autopilot:", e);
    return sending ? new Response(null, { status: 500 }) : Response.json({ error: (e as Error).message.slice(0, 300) }, { status: 500 });
  }
}

/** Without this, a server that can't reach the internet would find that nobody has a website. */
async function canOpenWebsites() {
  if (!(await fetchHome("example.com"))) throw new Error("The website's server can't open other websites, so nothing could be checked.");
}
