"use client";
import type { Lead, Status } from "@finder/core";
import { useMemo, useState } from "react";
import { Saved } from "@/components/Saved";
import { Search } from "@/components/Search";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { UseLeads } from "@/lib/leads";

export type Message = { text: string; bad?: boolean; sheets?: boolean } | null;

export default function Finder({ useLeads, account, autopilot }: { useLeads: UseLeads; autopilot?: React.ReactNode; account?: React.ReactNode }) {
  const [status, setStatus] = useState<Status>();
  const [shown, setShown] = useState<Lead[]>([]);
  const [message, setMessage] = useState<Message>(null);
  const store = useLeads(status, useMemo(() => shown.map((l) => l.id), [shown]));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">No Website Finder</h1>
          <p className="text-muted-foreground">Find small US businesses with no website of their own, then send each one a website design.</p>
        </div>
        {account}
      </header>
      <Tabs defaultValue="search" onValueChange={() => setMessage(null)}>
        <TabsList>
          <TabsTrigger value="search">Search</TabsTrigger>
          <TabsTrigger value="saved">My leads</TabsTrigger>
          {autopilot && <TabsTrigger value="autopilot">Autopilot</TabsTrigger>}
        </TabsList>
        <p role="status" className={`min-h-6 text-sm ${message?.bad ? "text-destructive" : ""}`}>
          {message?.text}
          {message?.sheets && <> <a className="underline" href="https://sheets.new" target="_blank" rel="noopener noreferrer">Open a new Google Sheet</a>, click cell A1 and paste.</>}
        </p>
        <TabsContent value="search" forceMount className="data-[state=inactive]:hidden">
          <Search store={store} leads={shown} setLeads={setShown} say={setMessage} />
        </TabsContent>
        <TabsContent value="saved">
          <Saved store={store} status={status} setStatus={setStatus} say={setMessage} />
        </TabsContent>
        {autopilot && <TabsContent value="autopilot">{autopilot}</TabsContent>}
      </Tabs>
    </main>
  );
}
