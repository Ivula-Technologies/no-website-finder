"use client";
import { buildEmail, DEFAULT_TEMPLATE, firstEmail, templateProblem, type SavedLead, type Sender, type Template } from "@finder/core";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/api";

const KEY = "no-website-finder-template";
export function storedTemplate(): Template {
  try { return { ...DEFAULT_TEMPLATE, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return DEFAULT_TEMPLATE; }
}
let settings: Promise<{ missing: string[]; sender?: Sender; autopilot: boolean }> | undefined;
/** Loaded once. A failed load is tried again next time. */
export function outreachSettings() {
  settings ??= call("/api/outreach").then((r) => r.json());
  settings.catch(() => { settings = undefined; });
  return settings;
}
export const canEmail = (l: SavedLead) => Boolean(l.email) && !l.emailedAt && !l.optedOut && l.status !== "not_interested";

/** Review the message, then send it to the chosen leads one by one. */
export function Outreach({ leads, close }: { leads: SavedLead[]; close: (result?: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const stopped = useRef(false);
  const [t, setT] = useState(storedTemplate);
  const [missing, setMissing] = useState<string[]>();
  const [sender, setSender] = useState<Sender>();
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => {
    box.current?.showModal();
    outreachSettings().then((r) => { setMissing(r.missing); setSender(r.sender); }, (e: Error) => setError(e.message));
  }, []);
  const change = (next: Template) => { setT(next); localStorage.setItem(KEY, JSON.stringify(next)); };
  const problem = templateProblem(t);
  const first = leads[0];
  const sample = buildEmail({ template: t, lead: first, link: "(link to their design)", stopLink: "(opt-out link)", postalAddress: "(your postal address)", sender });

  async function send() {
    setError("");
    stopped.current = false;
    let sent = 0;
    const skipped: string[] = [];
    let why = "";
    try {
      for (const [i, l] of leads.entries()) {
        if (stopped.current) { why = "Stopped."; break; }
        setProgress(`Sending ${i + 1} of ${leads.length}…`);
        const r = await (await call("/api/outreach", { id: l.id, template: t })).json();
        if (r.stop) { why = r.stop; break; }
        if (r.sent) sent++; else skipped.push(`${l.name}: ${r.skip}`);
        if (i < leads.length - 1) await new Promise((done) => setTimeout(done, 3000)); // a steady pace, not a burst
      }
    } catch (e) { why = (e as Error).message; }
    close([`Sent ${sent} of ${leads.length}.`, why, skipped.length ? `Skipped ${skipped.join(" ")}` : ""].filter(Boolean).join(" "));
  }

  return (
    <dialog ref={box} aria-labelledby="outreach-title" onCancel={(e) => { e.preventDefault(); if (!progress) close(); }}
      className="bg-background text-foreground m-auto w-[min(60rem,calc(100vw-2rem))] rounded-xl border p-6 backdrop:bg-black/50">
      <h2 id="outreach-title" className="text-xl font-semibold">Email {leads.length === 1 ? first.name : `${leads.length} businesses`}</h2>
      <p className="text-muted-foreground mt-1 text-sm">Each one gets its own design. {"{business}"}, {"{city}"}, {"{link}"} and {"{sender}"} are filled in for you.</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div className="grid content-start gap-4">
          <div className="grid gap-1.5"><Label htmlFor="subject">Subject</Label>
            <Input id="subject" value={t.subject} disabled={!!progress} onChange={(e) => change({ ...t, subject: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label htmlFor="message">Message</Label>
            <Textarea id="message" rows={15} value={t.message} disabled={!!progress} onChange={(e) => change({ ...t, message: e.target.value })} /></div>
          <Button variant="ghost" size="sm" className="justify-self-start" disabled={!!progress} onClick={() => change(DEFAULT_TEMPLATE)}>Use the original message</Button>
        </div>
        <div>
          <p className="text-sm">To <b>{firstEmail(first)}</b>{leads.length > 1 && ` and ${leads.length - 1} more`}</p>
          <p className="mt-1 text-sm font-medium">{sample.subject}</p>
          <div className="mt-3 max-h-[26rem] overflow-auto rounded-md border bg-white p-4" inert dangerouslySetInnerHTML={{ __html: sample.html }} />
        </div>
      </div>
      {missing?.length ? <p className="mt-4 text-sm">Sending isn&apos;t set up yet. Still needed: {missing.join(", ")}.</p> : null}
      <p role="status" className={`mt-4 min-h-5 text-sm ${progress ? "" : "text-destructive"}`}>{progress ?? (problem || error)}</p>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => (progress ? (stopped.current = true) : close())}>{progress ? "Stop" : "Cancel"}</Button>
        <Button disabled={!!progress || !!problem || !missing || missing.length > 0} onClick={send}>Send {leads.length === 1 ? "email" : `${leads.length} emails`}</Button>
      </div>
    </dialog>
  );
}
