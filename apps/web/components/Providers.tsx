"use client";
import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { CLERK_KEY, CONVEX_URL, MODE } from "@/lib/env";

const convex = MODE === "live" ? new ConvexReactClient(CONVEX_URL!) : null;

export function Providers({ children }: { children: React.ReactNode }) {
  if (!convex) return <>{children}</>;
  return (
    <ClerkProvider publishableKey={CLERK_KEY}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>{children}</ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
