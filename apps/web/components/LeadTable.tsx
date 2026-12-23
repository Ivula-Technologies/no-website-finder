import { googleUrl, type Lead } from "@finder/core";

export function LeadTable({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-card max-h-[70vh] overflow-auto rounded-xl border" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function LeadHead({ first, last }: { first?: React.ReactNode; last?: string[] }) {
  return (
    <thead className="bg-card sticky top-0 z-[1]">
      <tr>
        {first && <th className="p-3">{first}</th>}
        {["Business", "Phone", "Email", "Address", "Online", ...(last ?? [])].map((h) => <th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}
      </tr>
    </thead>
  );
}

export function LeadCells({ lead: l }: { lead: Lead }) {
  const link = "text-primary underline underline-offset-2";
  return (
    <>
      <td className="p-3"><span className="font-medium">{l.name}</span><span className="text-muted-foreground block text-xs">{l.category}</span></td>
      <td className="p-3 whitespace-nowrap tabular-nums">{l.phone.split(", ").filter(Boolean).map((p) => <a key={p} className="block" href={`tel:+1${p.replace(/\D/g, "")}`}>{p}</a>)}</td>
      <td className="min-w-44 p-3 wrap-anywhere">{l.email}</td>
      <td className="min-w-40 p-3">{[l.address, l.city, [l.state, l.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</td>
      <td className="p-3 whitespace-nowrap">
        {/^https?:\/\//.test(l.social) && <a className={`${link} block`} href={l.social} target="_blank" rel="noopener noreferrer">Social page</a>}
        <a className={link} href={googleUrl(l)} target="_blank" rel="noopener noreferrer">Google it</a>
      </td>
    </>
  );
}
