"use client";
import { BUSINESS_TYPES, STATES, type City, type Lead, type Stats } from "@finder/core";
import { useState } from "react";
import { CityPicker, cityLabel } from "@/components/CityPicker";
import { LeadCells, LeadHead, LeadTable } from "@/components/LeadTable";
import type { Message } from "@/components/Finder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { call, copyForSheets, download } from "@/lib/api";
import type { LeadStore } from "@/lib/leads";

const n = (x: number) => x.toLocaleString("en-US");
const text = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
type Result = { total: number; stats: Stats; search: unknown; exclude: string[] };
type Props = { store: LeadStore; leads: Lead[]; setLeads: (l: Lead[]) => void; say: (m: Message) => void };

export function Search({ store, leads, setLeads, say }: Props) {
  const [mode, setMode] = useState("city");
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState<City | null>(null);
  const [radius, setRadius] = useState("10");
  const [state, setState] = useState("AL");
  const [types, setTypes] = useState<string[]>([]);
  const [needPhone, setNeedPhone] = useState(true);
  const [needEmail, setNeedEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  /** Run something slow: one at a time, with failures shown. */
  async function run(work: () => Promise<void>) {
    setBusy(true);
    try { await work(); } catch (e) { say({ text: text(e), bad: true }); }
    setBusy(false);
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      say({ text: mode === "state" ? "Searching the whole state. This can take a minute…" : "Searching…" });
      let place = city;
      if (mode === "city" && !place) {
        [place = null] = (await (await call("/api/cities?q=" + encodeURIComponent(cityText))).json()) as City[];
        if (!place) throw new Error('No US city by that name. Try "City, ST".');
        setCity(place);
        setCityText(cityLabel(place));
      }
      const search = {
        area: place && mode === "city" ? { lat: place.lat, lon: place.lon, radius: Number(radius) } : { state },
        label: place && mode === "city" ? cityLabel(place) : STATES[state],
        options: { types, needPhone, needEmail },
      };
      const r = await (await call("/api/search", search)).json();
      setLeads(r.leads);
      setPicked(new Set());
      setResult({ total: r.total, stats: r.stats, search, exclude: [] });
      say(r.total ? null : { text: "Nothing matched. Try a larger radius, more business types, or fewer contact requirements." });
    });
  };

  const body = () => ({ search: result!.search, exclude: result!.exclude });
  const save = () => run(async () => {
    const chosen = leads.filter((l) => picked.has(l.id));
    const added = await store.save(chosen);
    setPicked(new Set());
    say({ text: `Added ${n(added)} to My leads.${added < chosen.length ? ` ${n(chosen.length - added)} already there.` : ""}` });
  });
  const check = () => run(async () => {
    let left = leads;
    const gone: string[] = [];
    for (let i = 0; i < leads.length; i += 20) {
      say({ text: `Checking ${n(Math.min(i + 20, leads.length))} of ${n(leads.length)}… ${gone.length} had a website` });
      const { found } = await (await call("/api/check", { leads: leads.slice(i, i + 20), first: i === 0 })).json();
      gone.push(...Object.keys(found));
      left = left.filter((l) => !(l.id in found));
      setLeads(left);
      setResult({ ...result!, total: result!.total - gone.length, exclude: [...result!.exclude, ...gone] });
    }
    setPicked((p) => new Set([...p].filter((id) => !gone.includes(id))));
    say({ text: `Checked ${n(leads.length)}. Removed ${gone.length} that turned out to have a website.` });
  });

  const unsaved = leads.filter((l) => !store.savedIds.has(l.id));
  const allPicked = unsaved.length > 0 && unsaved.every((l) => picked.has(l.id));
  const toggle = (id: string) => setPicked((p) => { const s = new Set(p); if (!s.delete(id)) s.add(id); return s; });
  const s = result?.stats;

  return (
    <>
      <form onSubmit={submit} className="bg-card grid gap-5 rounded-xl border p-5">
        <div className="grid gap-4 sm:grid-cols-[180px_1fr_160px]">
          <div className="grid gap-1.5"><Label htmlFor="mode">Search</Label>
            <NativeSelect id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="city">Around a city</option><option value="state">A whole state</option>
            </NativeSelect></div>
          {mode === "city" ? <>
            <div className="grid gap-1.5"><Label htmlFor="city">City or town</Label>
              <CityPicker text={cityText} setText={setCityText} onPick={setCity} /></div>
            <div className="grid gap-1.5"><Label htmlFor="radius">Within</Label>
              <NativeSelect id="radius" value={radius} onChange={(e) => setRadius(e.target.value)}>
                {[5, 10, 25, 50].map((m) => <option key={m} value={m}>{m} miles</option>)}
              </NativeSelect></div>
          </> : (
            <div className="grid gap-1.5"><Label htmlFor="state">State</Label>
              <NativeSelect id="state" value={state} onChange={(e) => setState(e.target.value)}>
                {Object.entries(STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </NativeSelect></div>
          )}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Business types <span className="text-muted-foreground font-normal">(pick none for all)</span></legend>
          <div className="flex flex-wrap gap-2">
            {Object.keys(BUSINESS_TYPES).map((t) => (
              <label key={t} className="has-checked:bg-accent has-checked:border-primary has-focus-visible:ring-ring/50 cursor-pointer rounded-md border px-3 py-1.5 text-sm has-focus-visible:ring-[3px]">
                <input type="checkbox" className="sr-only" checked={types.includes(t)}
                  onChange={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])} />{t}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Tick label="Must have a phone number" checked={needPhone} set={setNeedPhone} />
          <Tick label="Must have an email" checked={needEmail} set={setNeedEmail} />
          <Button type="submit" size="lg" disabled={busy}>Find businesses</Button>
        </div>
      </form>

      {result && s && result.total > 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">{n(result.total)} {result.total === 1 ? "business" : "businesses"} without a website</h2>
          <p className="text-muted-foreground text-sm">
            From {n(s.scanned)} places, {n(s.noWebsite)} listed no website. Removed: {n(s.hasSiteElsewhere)} with signs of a site, {n(s.chain)} chains, {n(s.notBusiness)} churches, parks and similar, {n(s.closedOrDoubtful)} closed or doubtful, {n(s.noContact)} missing the contact details you need, {n(s.duplicate)} duplicates{s.otherType ? `, ${n(s.otherType)} other types` : ""}.
          </p>
          <div className="my-4 flex flex-wrap gap-2">
            <Button onClick={save} disabled={busy || !picked.size}>Save {picked.size ? n(picked.size) : "selected"} to My leads</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(async () => { say({ text: "Preparing the file…" }); await download("xlsx", body()); say(null); })}>Download Excel</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(async () => { await copyForSheets(body()); say({ text: "Copied.", sheets: true }); })}>Copy for Google Sheets</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(async () => { say({ text: "Preparing the file…" }); await download("csv", body()); say(null); })}>Download CSV</Button>
            <Button variant="outline" disabled={busy} onClick={check}>Double-check for websites</Button>
          </div>
          <LeadTable label="Search results">
            <LeadHead first={<input type="checkbox" aria-label="Select all" className="accent-primary size-4" checked={allPicked} disabled={!unsaved.length}
              onChange={() => setPicked(allPicked ? new Set() : new Set(unsaved.map((l) => l.id)))} />} />
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="border-t align-top">
                  <td className="p-3">
                    {store.savedIds.has(l.id) ? <Badge variant="success">Saved</Badge>
                      : <input type="checkbox" aria-label={`Select ${l.name}`} className="accent-primary size-4" checked={picked.has(l.id)} onChange={() => toggle(l.id)} />}
                  </td>
                  <LeadCells lead={l} />
                </tr>
              ))}
            </tbody>
          </LeadTable>
          {result.total > leads.length && <p className="text-muted-foreground mt-2 text-sm">Showing the first {n(leads.length)}. Exports include all {n(result.total)}.</p>}
        </section>
      )}
    </>
  );
}

function Tick({ label, checked, set }: { label: string; checked: boolean; set: (b: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" className="accent-primary size-4" checked={checked} onChange={(e) => set(e.target.checked)} />{label}
    </label>
  );
}
