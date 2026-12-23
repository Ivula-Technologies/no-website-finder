import type { Metadata } from "next";
import { COMPANY } from "@finder/core";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: `Stop emails from ${COMPANY}` };

export default async function Stop({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ done?: string }> }) {
  const { slug } = await params;
  const { done } = await searchParams;
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center gap-4 p-6">
      {done ? <>
        <h1 className="text-2xl font-semibold">You won&apos;t hear from us again</h1>
        <p>We&apos;ve taken the design down and won&apos;t email you again.</p>
      </> : <>
        <h1 className="text-2xl font-semibold">Stop emails from {COMPANY}?</h1>
        <p>We&apos;ll take down the design we made for you and won&apos;t contact you again.</p>
        <form method="post" action={`/api/unsubscribe/${encodeURIComponent(slug)}`}><Button type="submit" size="lg">Don&apos;t contact me again</Button></form>
      </>}
    </main>
  );
}
