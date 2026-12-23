import { api } from "@convex/_generated/api";
import { fetchMutation } from "convex/nextjs";
import { NextResponse } from "next/server";
import { CONVEX_URL, MODE } from "@/lib/env";

type Params = { params: Promise<{ slug: string }> };

/** Public. Used by the opt-out page, and by the unsubscribe button in mail apps. */
export async function POST(_req: Request, { params }: Params) {
  if (MODE !== "live") return new Response("Not set up", { status: 503 });
  const { slug } = await params;
  await fetchMutation(api.outreach.optOut, { slug }, { url: CONVEX_URL });
  // A relative address, because the site runs behind cPanel's proxy.
  return new NextResponse(null, { status: 303, headers: { Location: `/u/${encodeURIComponent(slug)}?done=1` } });
}

/** Some mail apps open the link instead. Show the page, so link scanners can't opt anyone out. */
export async function GET(_req: Request, { params }: Params) {
  return new NextResponse(null, { status: 303, headers: { Location: `/u/${encodeURIComponent((await params).slug)}` } });
}
