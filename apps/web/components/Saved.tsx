"use client";
import { fill, STATUSES, type SavedLead, type Sender, type Status } from "@finder/core";
import { useEffect, useRef, useState } from "react";
import type { Message } from "@/components/Finder";
import { LeadCells, LeadHead, LeadTable } from "@/components/LeadTable";
import { canEmail, Outreach, outreachSettings, storedTemplate } from "@/components/Outreach";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { copyForSheets, download } from "@/lib/api";
import type { LeadStore } from "@/lib/leads";

const statusOptions = Object.entries(STATUSES).map(([k, label]) => <option key={k} value={k}>{label}</option>);
type Props = { store: LeadStore; status?: Status; setStatus: (s?: Status) => void; say: (m: Message) => void };

export function Saved({ store, status, setStatus, say }: Props) {
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [emailing, setEmailing] = useState<SavedLead[]>();
  const [sender, setSender] = useState<Sender>();
  useEffect(() => { outreachSettings().then((r) => setSender(r.sender), () => {}); }, []);
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    try { await work(); } catch (e) { say({ text: e instanceof Error ? e.message : "That didn't save. Please try again.", bad: true }); }
    setBusy(false);
  }
  const leads = store.leads;
  const open = leads?.filter(canEmail) ?? [];
  const chosen = open.filter((l) => picked.has(l.id));
  const allPicked = open.length > 0 && chosen.length === open.length;
  const toggle = (id: string) => setPicked((p) => { const s = new Set(p); if (!s.delete(id)) s.add(id); return s; });
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-48">
          <NativeSelect aria-label="Show" value={status ?? ""} onChange={(e) => setStatus((e.target.value || undefined) as Status | undefined)}>
            <option value="">All leads</option>{statusOptions}
          </NativeSelect>
        </div>
        <Button disabled={busy || !chosen.length} onClick={() => setEmailing(chosen)}>Email a design to {chosen.length || "selected"}</Button>
        <Button variant="outline" disabled={busy || !leads?.length} onClick={() => run(async () => download("xlsx", { leads: await store.all() }))}>Download Excel</Button>
        <Button variant="outline" disabled={busy || !leads?.length} onClick={() => run(async () => { await copyForSheets({ leads: await store.all() }); say({ text: "Copied.", sheets: true }); })}>Copy for Google Sheets</Button>
      </div>
      {!leads ? <p>Loading…</p> : !leads.length ? (
        <p className="text-muted-foreground rounded-xl border p-8 text-center">
          {status ? "No leads with this status." : "Nothing here yet. Search, tick the businesses you want, and save them."}
        </p>
      ) : (
        <LeadTable label="My leads">
          <LeadHead last={["Design", "Status", "Notes"]} first={<input type="checkbox" aria-label="Select everyone who can be emailed" className="accent-primary size-4"
            checked={allPicked} disabled={!open.length} onChange={() => setPicked(allPicked ? new Set() : new Set(open.map((l) => l.id)))} />} />
          <tbody>{leads.map((l) => <SavedRow key={l.id} lead={l} sender={sender} store={store} run={run} say={say} picked={picked.has(l.id)} toggle={() => toggle(l.id)} />)}</tbody>
        </LeadTable>
      )}
      {store.more && <Button variant="outline" className="mt-3" onClick={store.more}>Show more</Button>}
      {emailing && <Outreach leads={emailing} close={(result) => { setEmailing(undefined); if (result) { setPicked(new Set()); say({ text: result }); } }} />}
    </section>
  );
}

type RowProps = { lead: SavedLead; sender?: Sender; store: LeadStore; run: (w: () => Promise<unknown>) => Promise<void>; say: Props["say"]; picked: boolean; toggle: () => void };

function SavedRow({ lead, sender, store, run, say, picked, toggle }: RowProps) {
  const design = store.designUrl(lead);
  // For businesses without an email: paste it into their Facebook page or contact form.
  const copy = () => run(async () => {
    // Safari only allows the copy if the clipboard is claimed before the data arrives.
    const text = outreachSettings().then(({ sender }) => new Blob([fill(storedTemplate().message, lead, new URL(design, location.href).href, sender)], { type: "text/plain" }));
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    say({ text: `Copied the message for ${lead.name}.` });
  });
  // Opens your own WhatsApp with the message written. Nothing is sent until you press send there.
  const chat = () => {
    const text = fill(storedTemplate().message, lead, new URL(design, location.href).href, sender);
    window.open(`https://wa.me/1${lead.phone.split(",")[0].replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  return (
    <tr className="border-t align-top">
      <td className="p-3">
        {lead.optedOut ? <Badge variant="outline">Opted out</Badge> : lead.emailedAt ? <Badge variant="success">Emailed</Badge>
          : canEmail(lead) && <input type="checkbox" aria-label={`Select ${lead.name}`} className="accent-primary size-4" checked={picked} onChange={toggle} />}
      </td>
      <LeadCells lead={lead} />
      <td className="p-3 whitespace-nowrap">
        {!lead.optedOut && <>
          <a className="text-primary block underline underline-offset-2" href={design} target="_blank" rel="noopener noreferrer">View design</a>
          <button type="button" className="text-primary cursor-pointer underline underline-offset-2" onClick={copy}>Copy message</button>
          {lead.phone && lead.status !== "not_interested" && <button type="button" className="text-primary block cursor-pointer underline underline-offset-2" onClick={chat}>Open in WhatsApp</button>}
        </>}
        <button type="button" className="text-muted-foreground block cursor-pointer underline underline-offset-2" aria-label={`Remove ${lead.name}`}
          onClick={() => { if (confirm(`Remove ${lead.name} and its notes? Its design page will stop working too.`)) void run(() => store.remove(lead.id)); }}>Remove</button>
      </td>
      <td className="min-w-48 p-3">
        <NativeSelect aria-label={`Status of ${lead.name}`} value={lead.status}
          onChange={(e) => { const status = e.target.value as Status; void run(() => store.update(lead.id, { status })); }}>{statusOptions}</NativeSelect>
      </td>
      <td className="min-w-48 p-3">
        {lead.interest && <p className="mb-2 max-w-72 text-sm break-words whitespace-pre-line"><b>Likes the design.</b>{" "}{[lead.interest.name, lead.interest.contact, lead.interest.message].filter(Boolean).join("\n")}</p>}
        <Notes lead={lead} save={(notes) => run(() => store.update(lead.id, { notes }))} />
      </td>
    </tr>
  );
}

/** Saves shortly after you stop typing, and straight away when you leave the box. */
function Notes({ lead, save }: { lead: SavedLead; save: (notes: string) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null); // null: nothing unsaved, show the stored note
  const latest = useRef(save);
  useEffect(() => { latest.current = save; });
  useEffect(() => {
    if (draft === null || draft === lead.notes) return;
    const timer = setTimeout(() => void latest.current(draft), 600);
    return () => clearTimeout(timer);
  }, [draft, lead.notes]);
  return (
    <Textarea aria-label={`Notes on ${lead.name}`} rows={2} maxLength={5000} value={draft ?? lead.notes}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={async () => {
        if (draft !== null && draft !== lead.notes) await save(draft);
        setDraft(null);
      }} />
  );
}
