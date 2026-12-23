"use client";
import { SignInButton, UserButton } from "@clerk/nextjs";
import { Authenticated, AuthLoading, Unauthenticated, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { Autopilot } from "@/components/Autopilot";
import Finder from "@/components/Finder";
import { Button } from "@/components/ui/button";
import { MODE } from "@/lib/env";
import { useLiveLeads, useLocalLeads } from "@/lib/leads";

export default function Page() {
  if (MODE === "locked") return <Notice title="Not set up yet">Add the Clerk and Convex keys to this site, then deploy it again. Until then it stays locked.</Notice>;
  if (MODE === "local") return <Finder useLeads={useLocalLeads} />;
  return (
    <>
      <AuthLoading><Notice>Loading…</Notice></AuthLoading>
      <Unauthenticated>
        <Notice title="No Website Finder">
          <SignInButton mode="modal"><Button size="lg" className="mt-4">Sign in</Button></SignInButton>
        </Notice>
      </Unauthenticated>
      <Authenticated><SignedIn /></Authenticated>
    </>
  );
}

function SignedIn() {
  const access = useQuery(api.access.mine);
  if (access === undefined) return <Notice>Loading…</Notice>;
  if (!access) {
    return (
      <Notice title="No access">
        This account isn&apos;t on the list of people who can use this app.
        <div className="mt-4 flex justify-center"><UserButton /></div>
      </Notice>
    );
  }
  return <Finder useLeads={useLiveLeads} account={<UserButton />} autopilot={<Autopilot />} />;
}

function Notice({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="max-w-md text-center">
        {title && <h1 className="mb-2 text-3xl font-semibold">{title}</h1>}
        <div className="text-muted-foreground">{children}</div>
      </div>
    </main>
  );
}
