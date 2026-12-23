import { COMPANY, designFor, type Design, type Lead } from "@finder/core";
import { archivo, figtree, fraunces } from "@/lib/fonts";

export type Shown = Pick<Lead, "name" | "category" | "phone" | "address" | "city" | "state" | "zip">;
type Part = { b: Shown; d: Design; tel?: string; phone?: string; place: string; map: string };

const field = "rounded-md border border-neutral-400 bg-white px-3 py-2.5 text-base font-normal";

/** The design a business is shown. Everything in it is their public listing or general sample text. */
export function DesignPage({ business: b, slug, replyTo, whatsapp, thanks }: { business: Shown; slug: string; replyTo?: string; whatsapp?: string; thanks?: boolean }) {
  const d = designFor(b);
  const phone = b.phone.split(", ")[0] || undefined;
  const place = [b.address, b.city, [b.state, b.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const part: Part = {
    b, d, phone, tel: phone && `tel:+1${phone.replace(/\D/g, "")}`, place,
    map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${place}`)}`,
  };
  const Layout = { bold: Bold, warm: Warm, calm: Calm }[d.layout];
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
      <Layout {...part} />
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

function Action({ tel, map, d, children, invert }: Part & { children: React.ReactNode; invert?: boolean }) {
  const { main, onMain, soft, ink } = d.colors;
  return (
    <a href={tel ?? map} className="inline-block rounded-md px-7 py-4 text-lg font-bold transition-opacity hover:opacity-85"
      style={invert ? { background: soft, color: ink } : { background: main, color: onMain }}>{children}</a>
  );
}

/** Trades and garages: loud, dark, and the phone number is the point. */
function Bold(p: Part) {
  const { b, d, phone, tel, place, map } = p;
  const c = d.colors;
  return (
    <main className={archivo.className}>
      <section style={{ background: c.main, color: c.onMain }} className="px-5 pt-6 pb-16 md:pb-24">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <span className="text-xl font-extrabold">{b.name}</span>
            {phone && <a href={tel} className="text-lg font-semibold tabular-nums">{phone}</a>}
          </div>
          <h1 className="mt-20 max-w-[13ch] text-[clamp(2.9rem,9.5vw,7.5rem)] leading-[0.95] font-extrabold tracking-[-0.03em] text-balance [font-stretch:85%] md:mt-28">{d.headline}</h1>
          <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-6">
            <Action {...p} invert>{phone ? `Call ${phone}` : "Find us"}</Action>
            <p className="max-w-[36ch] text-lg">{d.intro}</p>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-[74.5rem] gap-10 px-5 py-20 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl font-extrabold">{d.offerTitle}</h2>
        <ul>{d.offers.map((o) => <li key={o} className="border-t-2 py-4 text-2xl font-semibold md:text-3xl" style={{ borderColor: c.ink }}>{o}</li>)}</ul>
      </section>
      <section style={{ background: c.soft, color: c.ink }} className="px-5 py-14">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8">
          <div><h2 className="text-3xl font-extrabold">{b.city ? `Serving ${b.city}` : "Find us"}</h2>
            {place && <a className="mt-2 block text-lg underline underline-offset-4" href={map}>{place}</a>}</div>
          {phone && <a href={tel} className="text-4xl font-extrabold tracking-tight tabular-nums md:text-6xl">{phone}</a>}
        </div>
      </section>
    </main>
  );
}

/** Food, shops and places to visit: a sign over the door, then a menu. */
function Warm(p: Part) {
  const { b, d, phone, tel, place, map } = p;
  const c = d.colors;
  return (
    <main>
      <section className="px-5 pt-16 pb-14 text-center md:pt-24">
        <h1 className={`${fraunces.className} mx-auto max-w-[14ch] text-[clamp(2.8rem,9vw,7rem)] leading-[0.98] font-semibold text-balance`} style={{ color: c.main }}>{b.name}</h1>
        <p className="mx-auto mt-7 max-w-[42ch] text-xl text-balance">{d.intro}</p>
        <div className="mt-9"><Action {...p}>{phone ? d.action : "Find us"}</Action></div>
      </section>
      <section className="px-5 py-16 md:py-24" style={{ background: c.main, color: c.onMain }}>
        <p className={`${fraunces.className} mx-auto max-w-[16ch] text-center text-[clamp(2.2rem,6vw,4.5rem)] leading-[1.05] text-balance`}>{d.headline}</p>
      </section>
      <section style={{ background: c.soft }} className="px-5 py-20">
        <div className="mx-auto max-w-2xl">
          <h2 className={`${fraunces.className} text-center text-4xl font-semibold`}>{d.offerTitle}</h2>
          <ul className="mt-10">{d.offers.map((o) => (
            <li key={o} className="flex items-baseline gap-3 py-3 text-xl"><span>{o}</span><span aria-hidden className="grow border-b-2 border-dotted" style={{ borderColor: c.main }} /><span className="text-base">Your details</span></li>
          ))}</ul>
        </div>
      </section>
      <section className="mx-auto grid max-w-4xl gap-10 px-5 py-20 text-lg md:grid-cols-3">
        <Info title="Visit" font={fraunces.className}>{place ? <a className="underline underline-offset-4" href={map}>{place}</a> : "Your address"}</Info>
        <Info title="Call" font={fraunces.className}>{phone ? <a className="underline underline-offset-4" href={tel}>{phone}</a> : "Your phone number"}</Info>
        <Info title="Hours" font={fraunces.className}>Your opening hours</Info>
      </section>
    </main>
  );
}

function Info({ title, font, children }: { title: string; font: string; children: React.ReactNode }) {
  return <div><h2 className={`${font} mb-2 text-2xl font-semibold`}>{title}</h2>{children}</div>;
}

/** Appointments and advice: quiet, split in two, easy to book. */
function Calm(p: Part) {
  const { b, d, phone, tel, place, map } = p;
  const c = d.colors;
  return (
    <main>
      <header className="mx-auto flex max-w-[74.5rem] flex-wrap items-center justify-between gap-3 px-5 py-6">
        <span className="text-xl font-bold">{b.name}</span>
        {phone && <a href={tel} className="font-semibold tabular-nums">{phone}</a>}
      </header>
      <section className="mx-auto grid max-w-[74.5rem] gap-10 px-5 pt-6 pb-20 md:grid-cols-2 md:items-center">
        <div>
          <h1 className="text-[clamp(2.5rem,5.6vw,4.4rem)] leading-[1.04] font-semibold tracking-[-0.02em] text-balance">{d.headline}</h1>
          <p className="mt-6 max-w-[44ch] text-xl">{d.intro}</p>
          <div className="mt-9"><Action {...p}>{phone ? d.action : "Find us"}</Action></div>
        </div>
        <div role="img" aria-label="Space for your photo" className="relative grid aspect-[5/4] place-items-end overflow-hidden rounded-[2rem] md:aspect-[4/5]" style={{ background: c.soft }}>
          <div className="absolute -top-[12%] -right-[18%] aspect-square w-[85%] rounded-full" style={{ background: c.main }} />
          <span className="relative w-full p-7 text-lg font-semibold" style={{ color: c.ink }}>Your photo here</span>
        </div>
      </section>
      <section style={{ background: c.main, color: c.onMain }} className="px-5 py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-4xl font-semibold">{d.offerTitle}</h2>
          <ul className="mt-10 grid gap-x-12 gap-y-6 text-2xl sm:grid-cols-2">{d.offers.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      </section>
      <section className="mx-auto flex max-w-[74.5rem] flex-wrap items-end justify-between gap-8 px-5 py-20">
        <div><h2 className="text-3xl font-semibold">Where to find us</h2>
          {place ? <a className="mt-3 block text-xl underline underline-offset-4" href={map}>{place}</a> : <p className="mt-3 text-xl">Your address</p>}</div>
        {phone && <a href={tel} className="text-3xl font-semibold tabular-nums" style={{ color: c.main }}>{phone}</a>}
      </section>
    </main>
  );
}
