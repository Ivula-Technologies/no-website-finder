import type { Metadata } from "next";
import type { Lead } from "@finder/core";
import { api } from "@convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DesignPage, type Shown } from "@/components/DesignPage";
import { CONVEX_URL, MODE } from "@/lib/env";
import { replyAddress, sender } from "@/lib/mail";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ d?: string; thanks?: string }> };

const load = cache(async (slug: string, d?: string): Promise<Shown> => {
  if (MODE === "live") return (await fetchQuery(api.outreach.design, { slug }, { url: CONVEX_URL })) ?? notFound();
  // While developing there is no database, so the page gets the business in its address.
  if (MODE !== "local" || !d) notFound();
  try { return { name: "", category: "", phone: "", address: "", city: "", state: "", zip: "", ...(JSON.parse(d) as Partial<Lead>) }; } catch { notFound(); }
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const b = await load((await params).slug, (await searchParams).d);
  return { title: `${b.name}: website design idea`, description: "A design idea, not the business's official website." };
}

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const { d, thanks } = await searchParams;
  return <DesignPage business={await load(slug, d)} slug={slug} replyTo={replyAddress()} whatsapp={sender().whatsapp} thanks={Boolean(thanks)} />;
}
