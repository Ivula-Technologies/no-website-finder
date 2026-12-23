"use client";
import type { Lead, SavedLead, Status } from "@finder/core";
import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { useConvex, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useCallback, useEffect, useMemo, useState } from "react";

export type LeadStore = {
  /** undefined while loading */
  leads: SavedLead[] | undefined;
  savedIds: Set<string>;
  more: (() => void) | null;
  save: (leads: Lead[]) => Promise<number>;
  update: (id: string, change: { status?: Status; notes?: string }) => Promise<unknown>;
  /** The page that shows this business its design. */
  designUrl: (lead: SavedLead) => string;
  remove: (id: string) => Promise<unknown>;
  /** Every saved lead with this status, for exporting. */
  all: () => Promise<SavedLead[]>;
};
export type UseLeads = (status: Status | undefined, shownIds: string[]) => LeadStore;

const PAGE = 50;
const fromDoc = ({ _id, name, category, phone, email, social, address, city, state, zip, confidence, status, notes, slug, emailedAt, optedOut, interest }: Doc<"leads">): SavedLead =>
  ({ id: _id, name, category, phone, email, social, address, city, state, zip, confidence, status, notes, slug, emailedAt, optedOut, interest });

export const useLiveLeads: UseLeads = (status, shownIds) => {
  const convex = useConvex();
  const page = usePaginatedQuery(api.leads.list, { status }, { initialNumItems: PAGE });
  const saved = useQuery(api.leads.saved, shownIds.length ? { placeIds: shownIds } : "skip");
  const save = useMutation(api.leads.save);
  const update = useMutation(api.leads.update);
  const remove = useMutation(api.leads.remove);
  return {
    leads: page.status === "LoadingFirstPage" ? undefined : page.results.map(fromDoc),
    savedIds: useMemo(() => new Set(saved ?? []), [saved]),
    more: page.status === "CanLoadMore" ? () => page.loadMore(PAGE) : null,
    save: async (leads) => {
      let added = 0;
      for (let i = 0; i < leads.length; i += 100) added += await save({ leads: leads.slice(i, i + 100) });
      return added;
    },
    update: (id, change) => update({ id: id as Id<"leads">, ...change }),
    designUrl: (l) => `/p/${l.slug}`,
    remove: (id) => remove({ id: id as Id<"leads"> }),
    all: async () => {
      const out: SavedLead[] = [];
      let cursor: string | null = null;
      for (;;) {
        const r: { page: Doc<"leads">[]; isDone: boolean; continueCursor: string } =
          await convex.query(api.leads.list, { status, paginationOpts: { cursor, numItems: 500 } });
        out.push(...r.page.map(fromDoc));
        if (r.isDone) return out;
        cursor = r.continueCursor;
      }
    },
  };
};

const KEY = "no-website-finder-leads";

/** Development without Convex: the list stays in this browser. */
export const useLocalLeads: UseLeads = (status) => {
  const [all, setAll] = useState<SavedLead[]>();
  useEffect(() => {
    let stored: SavedLead[] = [];
    try { stored = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { /* start empty */ }
    setAll(stored);
  }, []);
  // Always change the newest list, so two quick edits can't undo each other.
  const write = useCallback((change: (rows: SavedLead[]) => SavedLead[]) => {
    const next = change(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    localStorage.setItem(KEY, JSON.stringify(next));
    setAll(next);
  }, []);
  const rows = all ?? [];
  const shown = status ? rows.filter((l) => l.status === status) : rows;
  return {
    leads: all && shown,
    savedIds: useMemo(() => new Set(all?.map((l) => l.id)), [all]),
    more: null,
    save: async (leads) => {
      const have = new Set(rows.map((l) => l.id));
      const added = leads.filter((l) => !have.has(l.id)).map((l) => ({ ...l, status: "new" as const, notes: "" }));
      write((r) => [...added, ...r]);
      return added.length;
    },
    update: async (id, change) => write((r) => r.map((l) => (l.id === id ? { ...l, ...change } : l))),
    designUrl: ({ name, category, phone, address, city, state, zip }) =>
      `/p/local?d=${encodeURIComponent(JSON.stringify({ name, category, phone, address, city, state, zip }))}`,
    remove: async (id) => write((r) => r.filter((l) => l.id !== id)),
    all: async () => shown,
  };
};
