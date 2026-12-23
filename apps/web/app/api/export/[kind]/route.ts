import { toText, toXlsx } from "@finder/core/server";
import { guarded } from "@/lib/guard";
import { readLeads, readSearch } from "@/lib/request";
import { cachedSearch } from "@/lib/search-cache";

export const maxDuration = 300;
const MIME: Record<string, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  tsv: "text/plain; charset=utf-8",
};

/** Export a search ({ search, exclude }) or the saved list ({ leads }). */
export const POST = guarded(async (req, { params }: { params: Promise<{ kind: string }> }) => {
  const { kind } = await params;
  if (!Object.hasOwn(MIME, kind)) return Response.json({ error: "Unknown file type." }, { status: 404 });
  const body = await req.json();
  let label = "saved";
  let leads;
  if (body.leads) leads = readLeads(body.leads, 5000);
  else {
    const search = readSearch(body.search);
    const exclude = new Set<unknown>(Array.isArray(body.exclude) ? body.exclude : []);
    label = search.label;
    leads = (await cachedSearch(search)).leads.filter((l) => !exclude.has(l.id));
  }
  const data = kind === "xlsx" ? toXlsx(leads)
    : new TextEncoder().encode(kind === "csv" ? "\ufeff" + toText(leads, ",") : toText(leads, "\t"));
  // Streamed, because Vercel caps ordinary responses at 4.5 MB.
  let at = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(c) {
      if (at >= data.length) return c.close();
      c.enqueue(data.subarray(at, (at += 65_536)));
    },
  });
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leads";
  return new Response(stream, {
    headers: { "Content-Type": MIME[kind], "Content-Disposition": `attachment; filename="no-website-leads-${slug}.${kind}"` },
  });
});
