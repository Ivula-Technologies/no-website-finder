import { auth } from "@clerk/nextjs/server";
import { buildEmail, templateProblem, type Template } from "@finder/core";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { fetchMutation } from "convex/nextjs";
import { CONVEX_URL, MODE } from "@/lib/env";
import { autopilotReady } from "@/lib/autopilot";
import { BadRequest, guarded } from "@/lib/guard";
import { missingSettings, sendMail, sender, siteUrl } from "@/lib/mail";

export const maxDuration = 120;

/** What still has to be set up before emails can be sent. */
export const GET = guarded(async () => Response.json({ missing: MODE === "live" ? missingSettings() : ["the live site"], sender: sender(), autopilot: autopilotReady() }));

/** Send one email: { id, template }. Convex decides whether it may be sent. */
export const POST = guarded(async (req) => {
  const { id, template } = (await req.json()) as { id: string; template: Template };
  if (MODE !== "live" || missingSettings().length) throw new BadRequest("Sending isn't set up yet.");
  if (typeof id !== "string" || typeof template?.subject !== "string" || typeof template.message !== "string") throw new BadRequest("Nothing to send.");
  const problem = templateProblem(template);
  if (problem) throw new BadRequest(problem);

  const token = await (await auth()).getToken({ template: "convex" });
  const options = { url: CONVEX_URL, token: token ?? undefined };
  const { send, skip, stop } = await fetchMutation(api.outreach.claim, { id: id as Id<"leads"> }, options);
  if (!send) return Response.json({ skip, stop });

  const stopLink = `${siteUrl()}/u/${send.slug}`;
  const email = buildEmail({ template, lead: send, link: `${siteUrl()}/p/${send.slug}`, stopLink, postalAddress: process.env.OUTREACH_ADDRESS!.trim(), sender: sender() });
  const result = await sendMail({ to: send.email, ...email, stopUrl: `${siteUrl()}/api/unsubscribe/${send.slug}` });
  if (result.status !== "sent") console.error("Outreach email:", result.status, result.error);
  // "unsure" stays reserved, so it is never sent twice.
  if (result.status !== "unsure") {
    await fetchMutation(api.outreach.settle, {
      outreachId: send.outreachId, status: result.status, ...("error" in result && { error: result.error }),
    }, options);
  }
  if (result.status === "sent") return Response.json({ sent: true });
  return Response.json(result.stop
    ? { stop: `Your mail server didn't accept the email: ${result.error.slice(0, 200)}` }
    : { skip: "Their address was refused." });
});
