"use client";
import { STATUSES, type SavedLead, type Status } from "@finder/core";
import { useEffect, useRef, useState } from "react";
import type { Message } from "@/components/Finder";
import { LeadCells, LeadHead, LeadTable } from "@/components/LeadTable";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { copyForSheets, download } from "@/lib/api";
import type { LeadStore } from "@/lib/leads";

const statusOptions = Object.entries(STATUSES).map(([k, label]) => <option key={k} value={k}>{label}</option>);
type Props = { store: LeadStore; status?: Status; setStatus: (s?: Status) => void; say: (m: Message) => void };

export function Saved({ store, status, setStatus, say }: Props) {
  const [busy, setBusy] = useState(false);
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    try { await work(); } catch (e) { say({ text: e instanceof Error ? e.message : "That didn't save. Please try again.", bad: true }); }
    setBusy(false);
  }
  const leads = store.leads;
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-48">
          <NativeSelect aria-label="Show" value={status ?? ""} onChange={(e) => setStatus((e.target.value || undefined) as Status | undefined)}>
            <option value="">All leads</option>{statusOptions}
          </NativeSelect>
        </div>
        <Button variant="outline" disabled={busy || !leads?.length} onClick={() => run(async () => download("xlsx", { leads: await store.all() }))}>Download Excel</Button>
        <Button variant="outline" disabled={busy || !leads?.length} onClick={() => run(async () => { await copyForSheets({ leads: await store.all() }); say({ text: "Copied.", sheets: true }); })}>Copy for Google Sheets</Button>
      </div>
      {!leads ? <p>Loading…</p> : !leads.length ? (
        <p className="text-muted-foreground rounded-xl border p-8 text-center">
          {status ? "No leads with this status." : "Nothing here yet. Search, tick the businesses you want, and save them."}
        </p>
      ) : (
        <LeadTable label="My leads">
          <LeadHead last={["Status", "Notes", ""]} />
          <tbody>{leads.map((l) => <SavedRow key={l.id} lead={l} store={store} run={run} />)}</tbody>
        </LeadTable>
      )}
      {store.more && <Button variant="outline" className="mt-3" onClick={store.more}>Show more</Button>}
    </section>
  );
}

function SavedRow({ lead, store, run }: { lead: SavedLead; store: LeadStore; run: (w: () => Promise<unknown>) => Promise<void> }) {
  return (
    <tr className="border-t align-top">
      <LeadCells lead={lead} />
      <td className="min-w-40 p-3">
        <NativeSelect aria-label={`Status of ${lead.name}`} value={lead.status}
          onChange={(e) => { const status = e.target.value as Status; void run(() => store.update(lead.id, { status })); }}>{statusOptions}</NativeSelect>
      </td>
      <td className="min-w-40 p-3">
        <Notes lead={lead} save={(notes) => run(() => store.update(lead.id, { notes }))} />
      </td>
      <td className="p-1.5">
        <Button variant="ghost" size="sm" className="px-2" aria-label={`Remove ${lead.name}`}
          onClick={() => { if (confirm(`Remove ${lead.name} and its notes?`)) void run(() => store.remove(lead.id)); }}>Remove</Button>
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
