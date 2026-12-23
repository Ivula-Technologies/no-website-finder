"use client";
import type { City } from "@finder/core";
import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { call } from "@/lib/api";

export const cityLabel = (c: City) => `${c.name}, ${c.state}`;

export function CityPicker({ text, setText, onPick }: { text: string; setText: (s: string) => void; onPick: (c: City | null) => void }) {
  const [hits, setHits] = useState<City[]>([]);
  const [active, setActive] = useState(-1);
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const close = () => { request.current++; clearTimeout(timer.current); setHits([]); setActive(-1); };
  const pick = (c: City) => { close(); setText(cityLabel(c)); onPick(c); };
  function type(value: string) {
    setText(value);
    onPick(null);
    close();
    const mine = request.current;
    timer.current = setTimeout(async () => {
      try {
        const found: City[] = await (await call("/api/cities?q=" + encodeURIComponent(value))).json();
        if (mine === request.current) setHits(found);
      } catch { /* searching will show the problem */ }
    }, 180);
  }
  function keys(e: React.KeyboardEvent) {
    if (!hits.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((active + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(hits[active]);
    } else if (e.key === "Escape") close();
  }
  return (
    <div className="relative">
      <Input id="city" value={text} placeholder="Chattanooga, TN" autoComplete="off" role="combobox"
        aria-expanded={hits.length > 0} aria-controls="city-list" aria-activedescendant={active >= 0 ? `city-${active}` : undefined}
        onChange={(e) => type(e.target.value)} onKeyDown={keys} onBlur={close} />
      {hits.length > 0 && (
        <ul id="city-list" role="listbox" className="bg-popover absolute z-10 mt-1 w-full rounded-md border p-1 shadow-md">
          {hits.map((c, i) => (
            <li key={`${c.lat},${c.lon}`} id={`city-${i}`} role="option" aria-selected={i === active}
              className={`cursor-pointer rounded px-2 py-2 text-sm ${i === active ? "bg-accent" : "hover:bg-accent"}`}
              onMouseDown={(e) => { e.preventDefault(); pick(c); }}>
              {cityLabel(c)} {c.county && <span className="text-muted-foreground">({c.county})</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
