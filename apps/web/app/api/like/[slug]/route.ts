import { api } from "@convex/_generated/api";
import { fetchMutation } from "convex/nextjs";
import { NextResponse } from "next/server";
import { CONVEX_URL, MODE } from "@/lib/env";

/** Public: the "I like it" form on a design. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (MODE !== "live") return new Response("Not set up", { status: 503 });
  const { slug } = await params;
  const form = await req.formData().catch(() => null);
  if (!form) return new Response("Bad request", { status: 400 });
  const text = (k: string) => { const x = form.get(k); return typeof x === "string" ? x.slice(0, 2000) : ""; };
  if (!text("website")) {
    await fetchMutation(api.outreach.like, { slug, name: text("name"), contact: text("contact"), message: text("message") }, { url: CONVEX_URL });
  }
  return new NextResponse(null, { status: 303, headers: { Location: `/p/${encodeURIComponent(slug)}?thanks=1#reply` } });
}
