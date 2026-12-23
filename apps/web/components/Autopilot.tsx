"use client";
import { BUSINESS_TYPES, DEFAULT_TEMPLATE, STARTER_PLACES, templateProblem, type Place, type Template } from "@finder/core";
import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { CityPicker, cityLabel } from "@/components/CityPicker";
import { outreachSettings } from "@/components/Outreach";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type State = FunctionReturnType<typeof api.autopilot.status>;
type Config = { on: boolean; places: Place[]; types: string[]; template: Template };

export function Autopilot() {
  const state = useQuery(api.autopilot.status);
  const configure = useMutation(api.autopilot.configure);
  const [site, setSite] = useState<boolean>();
  useEffect(() => { outreachSettings().then((r) => setSite(r.autopilot), () => setSite(false)); }, []);
  if (!state || site === undefined) return <p>Loading…</p>;
  return <AutopilotForm state={state} site={site} configure={configure} />;
}

export function AutopilotForm({ state, site, configure }: { state: State; site: boolean; configure: (c: Config) => Promise<unknown> }) {
  const { row } = state;
  const [places, setPlaces] = useState<Place[]>(row?.places ?? STARTER_PLACES);
  const [types, setTypes] = useState(row?.types ?? []);
  const [template, setTemplate] = useState(row?.template ?? DEFAULT_TEMPLATE);
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const on = Boolean(row?.on);
  const missing = [!state.ready && "SITE_URL and AUTOPILOT_SECRET in Convex", !site && "AUTOPILOT_SECRET and the email settings in cPanel"].filter(Boolean);
  const problem = places.length ? templateProblem(template) : "Add at least one place.";
  const done = new Set(row?.places.filter((p) => p.done).map((p) => p.label));

  async function save(next: boolean) {
    setBusy(true);
    setError("");
    try {
      await configure({ on: next, places: places.map(({ label, lat, lon, radius }) => ({ label, lat, lon, radius })), types, template });
    } catch { setError("That didn't save. Please try again."); }
    setBusy(false);
  }

  return (
    <section className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
        <div>
          <h2 className="text-lg font-semibold">Autopilot is {on ? "on" : "off"}</h2>
          <p className="text-muted-foreground max-w-[65ch] text-sm">It finds businesses without a website and emails each one a design. You get an email when one of them likes it, or if it has to stop.</p>
          {row && <p className="mt-2 text-sm">{row.note} <span className="text-muted-foreground">{new Date(row.noteAt).toLocaleString()}</span></p>}
          <p className="mt-1 text-sm tabular-nums">{state.sent} of {state.limit} emails in the last 24 hours. {state.waiting} businesses waiting.</p>
        </div>
        <div className="flex gap-2">
          {on && <Button variant="outline" disabled={busy || !!problem} onClick={() => save(true)}>Save changes</Button>}
          <Button disabled={busy || (!on && (!!problem || missing.length > 0))} onClick={() => save(!on)}>{on ? "Turn off" : "Turn on"}</Button>
        </div>
        {missing.length > 0 && <p className="w-full text-sm">Before you can turn it on, add {missing.join(", and ")}.</p>}
        {(problem || error) && <p role="alert" className="text-destructive w-full text-sm">{problem || error}</p>}
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="grid content-start gap-6">
          <div>
            <h3 className="font-semibold">Places, in order</h3>
            <ul className="mt-2 max-h-72 divide-y overflow-auto rounded-md border">{places.map((p) => (
              <li key={p.label} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{p.label} {done.has(p.label) && <Badge variant="outline">Searched</Badge>}</span>
                <button type="button" className="text-muted-foreground cursor-pointer underline underline-offset-2" aria-label={`Remove ${p.label}`} onClick={() => setPlaces(places.filter((x) => x !== p))}>Remove</button>
              </li>
            ))}</ul>
            <div className="mt-3 grid gap-1.5"><Label htmlFor="city">Add a city</Label>
              <CityPicker text={city} setText={setCity} onPick={(c) => {
                if (!c) return;
                setCity("");
                if (!places.some((p) => p.label === cityLabel(c))) setPlaces([...places, { label: cityLabel(c), lat: c.lat, lon: c.lon, radius: 10 }]);
              }} /></div>
          </div>
          <fieldset>
            <legend className="font-semibold">Business types</legend>
            <p className="text-muted-foreground text-sm">Tick none to include them all.</p>
            <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">{Object.keys(BUSINESS_TYPES).map((t) => (
              <label key={t} className="flex items-center gap-2"><input type="checkbox" className="accent-primary size-4" checked={types.includes(t)}
                onChange={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])} />{t}</label>
            ))}</div>
          </fieldset>
        </div>
        <div className="grid content-start gap-4">
          <h3 className="font-semibold">Message</h3>
          <div className="grid gap-1.5"><Label htmlFor="auto-subject">Subject</Label>
            <Input id="auto-subject" value={template.subject} onChange={(e) => setTemplate({ ...template, subject: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label htmlFor="auto-message">Message</Label>
            <Textarea id="auto-message" rows={18} value={template.message} onChange={(e) => setTemplate({ ...template, message: e.target.value })} /></div>
          <p className="text-muted-foreground text-sm">Your postal address and an opt-out link are always added.</p>
        </div>
      </div>
    </section>
  );
}
