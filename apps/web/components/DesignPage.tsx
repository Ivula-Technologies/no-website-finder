import { ART, COMPANY, designFor, type Design, type Lead } from "@finder/core";
import { DesignPicker } from "@/components/DesignPicker";
import { DISPLAY, figtree } from "@/lib/fonts";

export type Shown = Pick<Lead, "name" | "category" | "phone" | "address" | "city" | "state" | "zip">;
type Part = { b: Shown; d: Design; display: string; tel?: string; phone?: string; place: string; map: string };

const field = "rounded-md border border-neutral-400 bg-white px-3 py-2.5 text-base font-normal";

/** The design a business is shown. Everything in it is their public listing or general sample text. */
export function DesignPage({ business: b, slug, replyTo, whatsapp, thanks }: { business: Shown; slug: string; replyTo?: string; whatsapp?: string; thanks?: boolean }) {
  const d = designFor(b);
  const phone = b.phone.split(", ")[0] || undefined;
  const place = [b.address, b.city, [b.state, b.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const part: Part = {
    b, d, phone, display: DISPLAY[d.font], tel: phone && `tel:+1${phone.replace(/\D/g, "")}`, place,
    map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${place}`)}`,
  };
  const Layout = { poster: Poster, split: Split, sign: Sign }[d.layout];
  const reply = replyTo && `mailto:${replyTo}?subject=${encodeURIComponent(`Website for ${b.name}`)}`;
  const chat = whatsapp && `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I'm from ${b.name}. I saw the website design you made for us.`)}`;
  return (
    <div className={`${figtree.className} flex min-h-screen flex-col`} style={{ background: d.colors.bg, color: d.colors.ink }}>
      <aside className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-white px-5 py-2.5 text-sm text-neutral-800 shadow-[0_1px_0_#0002]">
        <p>A design idea by {COMPANY}. This isn&apos;t {b.name}&apos;s official website.</p>
        <span className="flex gap-5 font-semibold underline underline-offset-2">
          {!thanks && <a href="#reply">I like it</a>}
          {reply && <a href={reply}>Ask for changes</a>}
        </span>
      </aside>
      <main>
        <Layout {...part} />
        <DesignPicker d={d} display={part.display} tel={part.tel} map={part.map} />
        <Offers p={part} />
        <Visit p={part} />
      </main>
      <section id="reply" className="mt-auto bg-white px-5 py-14 text-neutral-900">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold text-balance">{thanks ? "Thank you! We'll be in touch soon" : "Want this as your website?"}</h2>
            <p className="mt-3 max-w-[56ch] text-neutral-700">{thanks ? "We've got your message, and a person will get back to you." : "Tell us you like it, and we'll get back to you."} We made this from your public listing, so the words are samples. If it doesn&apos;t feel like you yet, we&apos;ll use your logo, colors, photos and services to build something closer to your brand.</p>
            {chat && <a href={chat} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block rounded-md border-2 border-neutral-900 px-6 py-3 font-semibold hover:bg-neutral-100">Message us on WhatsApp</a>}
          </div>
          {!thanks && (
            <form method="post" action={`/api/like/${encodeURIComponent(slug)}`} className="grid gap-4">
              <label className="grid gap-1.5 font-medium">Your name<input name="name" maxLength={100} autoComplete="name" className={field} /></label>
              <label className="grid gap-1.5 font-medium">Phone or email<input name="contact" required maxLength={200} className={field} /></label>
              <label className="grid gap-1.5 font-medium">Anything you&apos;d change? (optional)<textarea name="message" rows={3} maxLength={2000} className={field} /></label>
              {/* Hidden from people. Only bots fill it in. */}
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              <button type="submit" className="cursor-pointer justify-self-start rounded-md bg-neutral-900 px-7 py-3.5 text-lg font-semibold text-white hover:bg-neutral-700">I like it</button>
            </form>
          )}
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-sm text-neutral-600">Is this your business, and you&apos;d rather we took this down? <a className="underline" href={`/u/${encodeURIComponent(slug)}`}>Remove this page</a></p>
      </section>
    </div>
  );
}

/** The trade's drawing. Its line runs in from the nearest edge of the page, so it never crosses the words. */
function Drawing({ d, className, color, right }: { d: Design; className: string; color: string; right?: boolean }) {
  return (
    <svg viewBox="0 0 600 600" aria-hidden fill="none" stroke={color} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round"
      className={`design-line overflow-visible ${right ? "-scale-x-100" : ""} ${className}`}>
      {ART[d.art].map((path, i) => <path key={i} d={path} pathLength={1} style={{ animationDelay: `${0.15 + i * 0.35}s` }} />)}
    </svg>
  );
}

function Top({ p, color, name }: { p: Part; color: string; name: boolean }) {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-[86rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-6 md:px-12" style={{ color }}>
      <span className={`${p.display} text-2xl !leading-tight`}>{name ? p.b.name : [p.b.city, p.b.state].filter(Boolean).join(", ")}</span>
      {p.phone && <a href={p.tel} className="text-lg font-bold tabular-nums">{p.phone}</a>}
    </header>
  );
}

function Go({ p, background, color }: { p: Part; background: string; color: string }) {
  return <a href={p.tel ?? p.map} className="inline-block rounded-full px-8 py-4.5 text-lg font-bold transition-opacity hover:opacity-85" style={{ background, color }}>{p.phone ? p.d.action : "Find us"}</a>;
}

/** Smallest and largest headline size, held back so the longest word always fits across a phone. */
const sized = (text: string, vw: number, max: number) => {
  const longest = Math.max(...text.split(/[\s-]+/).map((w) => w.length), 6);
  return { fontSize: `clamp(min(3.4rem, ${(130 / longest).toFixed(1)}vw), ${Math.min(vw, 88 / longest).toFixed(1)}vw, ${max}rem)`, overflowWrap: "anywhere" as const };
};

/** Trades, garages, gyms: a wall of color, with the drawing as big as it goes. */
function Poster(p: Part) {
  const { d } = p, c = d.colors;
  return (
    <section className="relative overflow-hidden" style={{ background: c.main, color: c.onMain }}>
      <Top p={p} color={c.onMain} name />
      <div className="mx-auto grid max-w-[86rem] items-end gap-6 px-5 pt-8 pb-14 md:min-h-[38rem] md:grid-cols-[1.45fr_1fr] md:px-12 md:pb-20">
        <div className="relative z-10">
          <h1 className={`${p.display} text-balance`} style={sized(d.headline, 9.4, 9)}>{d.headline}</h1>
          <p className="mt-7 mb-9 max-w-[34ch] text-xl md:text-2xl">{d.intro}</p>
          <Go p={p} background={c.onMain} color={c.main} />
        </div>
        <Drawing d={d} color={c.pop} right className="mx-auto w-[min(88%,22rem)] md:w-full" />
      </div>
    </section>
  );
}

/** Salons, clinics, advisers: words on one side, the drawing on a panel of its own. */
function Split(p: Part) {
  const { d } = p, c = d.colors;
  return (
    <section className="overflow-hidden">
      <div className={`grid md:min-h-[44rem] ${d.flip ? "md:grid-cols-[1fr_1.2fr]" : "md:grid-cols-[1.2fr_1fr]"}`}>
        <div className={`flex flex-col ${d.flip ? "md:order-2" : ""}`}>
          <Top p={p} color={c.ink} name />
          <div className="my-auto px-5 pt-8 pb-14 md:px-12 md:py-16">
            <h1 className={`${p.display} text-balance`} style={sized(d.headline, 6.6, 6.6)}>{d.headline}</h1>
            <p className="mt-7 mb-9 max-w-[36ch] text-xl md:text-2xl">{d.intro}</p>
            <Go p={p} background={c.main} color={c.onMain} />
          </div>
        </div>
        <div className="grid place-items-center overflow-hidden px-8 py-12" style={{ background: c.main }}>
          <Drawing d={d} color={c.pop} className="w-[min(82%,30rem)]" />
        </div>
      </div>
    </section>
  );
}

/** Food, shops, places to go: the name is the sign over the door. */
function Sign(p: Part) {
  const { b, d } = p, c = d.colors;
  return (
    <>
      <section className="relative overflow-hidden" style={{ background: c.main, color: c.onMain }}>
        <Top p={p} color={c.onMain} name={false} />
        <div className={`mx-auto grid max-w-[86rem] items-center gap-8 px-5 pt-6 pb-16 md:min-h-[36rem] md:px-12 ${d.flip ? "md:grid-cols-[1fr_1.7fr]" : "md:grid-cols-[1.7fr_1fr]"}`}>
          <h1 className={`${p.display} relative z-10 text-balance ${d.flip ? "md:order-2" : ""}`} style={sized(b.name, Math.min(13, 150 / Math.max(b.name.length, 12)), 11)}>{b.name}</h1>
          <Drawing d={d} color={c.pop} right={!d.flip} className="mx-auto w-[min(78%,20rem)] md:w-full" />
        </div>
      </section>
      <section className="px-5 py-16 md:px-12 md:py-24" style={{ background: c.soft }}>
        <div className="mx-auto grid max-w-[80rem] items-end gap-8 md:grid-cols-[1.6fr_1fr]">
          <p className={`${p.display} text-[clamp(2.7rem,6.4vw,6rem)] text-balance`}>{d.headline}</p>
          <div><p className="mb-7 max-w-[34ch] text-xl md:text-2xl">{d.intro}</p><Go p={p} background={c.ink} color={c.bg} /></div>
        </div>
      </section>
    </>
  );
}

function Offers({ p }: { p: Part }) {
  const { d } = p, c = d.colors;
  const dark = d.layout !== "sign";
  return (
    <section className="px-5 py-20 md:px-12 md:py-28" style={dark ? { background: c.soft } : { background: c.main, color: c.onMain }}>
      <div className="mx-auto grid max-w-[80rem] gap-10 md:grid-cols-[1fr_1.5fr]">
        <div><h2 className={`${p.display} text-[clamp(2.4rem,5vw,4.5rem)] text-balance`}>{d.offerTitle}</h2>
          <p className="mt-4 max-w-[28ch] text-lg">Sample list. Yours would go here, with your own prices and photos.</p></div>
        <ul>{d.offers.map((o) => <li key={o} className={`${p.display} border-t-2 border-current py-5 text-[clamp(1.7rem,3.4vw,3rem)] !leading-tight`}>{o}</li>)}</ul>
      </div>
    </section>
  );
}

function Visit({ p }: { p: Part }) {
  const { d, phone, tel, place, map } = p;
  return (
    <section className="px-5 py-20 md:px-12 md:py-28">
      <div className="mx-auto max-w-[80rem]">
        <h2 className={`${p.display} text-[clamp(2.4rem,5vw,4.5rem)] text-balance`}>{phone ? "Give us a call." : "Come and see us."}</h2>
        {phone && <a href={tel} className={`${p.display} mt-5 block text-[clamp(2.75rem,11vw,10rem)] whitespace-nowrap tabular-nums transition-opacity hover:opacity-70`}>{phone.replace(/[()]/g, "").replace("-", " ")}</a>}
        <dl className="mt-10 grid gap-8 text-xl md:grid-cols-3">
          {([["Where", place ? <a key="a" className="underline underline-offset-4" href={map} target="_blank" rel="noopener noreferrer">{place}</a> : "Your address"], ["Open", "Your opening hours"], ["Follow", "Your Facebook and Instagram"]] as const).map(([k, v]) => (
            <div key={k} className="border-t-2 pt-4" style={{ borderColor: d.colors.ink }}><dt className="font-bold">{k}</dt><dd className="mt-1">{v}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}
