"use client";
import type { Design } from "@finder/core";
import { useState } from "react";

/** Visitors tap what they'd say, and see what the business can do about it. */
export function DesignPicker({ d, display, tel, map }: { d: Design; display: string; tel?: string; map: string }) {
  const [picked, setPicked] = useState(0);
  const [, title, text] = d.needs[picked];
  const c = d.colors;
  return (
    <section className="mx-auto grid max-w-[86rem] gap-10 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-12 md:py-28">
      <div>
        <h2 className={`${display} text-[clamp(2.4rem,5vw,4.5rem)] text-balance`}>{d.ask}</h2>
        <div className="mt-8 flex flex-wrap gap-3">
          {d.needs.map(([says], i) => (
            <button key={says} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)}
              className="cursor-pointer rounded-[1.4rem] rounded-bl-md border-2 px-5 py-3.5 text-left text-lg font-semibold transition-colors"
              style={i === picked ? { background: c.ink, color: c.bg, borderColor: c.ink } : { borderColor: c.ink }}>{says}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="flex min-h-72 flex-col items-start rounded-[2rem] p-8 md:p-12" style={{ background: c.soft }}>
        <h3 className={`${display} text-[clamp(2rem,3.4vw,3.1rem)] text-balance`}>{title}</h3>
        <p className="mt-4 mb-8 max-w-[36ch] text-xl">{text}</p>
        <a href={tel ?? map} className="mt-auto rounded-full px-7 py-4 text-lg font-bold transition-opacity hover:opacity-85" style={{ background: c.ink, color: c.bg }}>{tel ? "Call about this" : "Come and ask us"}</a>
      </div>
    </section>
  );
}
