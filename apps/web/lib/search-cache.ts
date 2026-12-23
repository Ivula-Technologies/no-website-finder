import { search } from "@finder/core/server";
import type { SearchBody } from "./request";

type Result = ReturnType<typeof search>;
let last: { key: string; at: number; result: Result } | null = null;

/** Reuses the latest search for its download. If another server answers, it is simply run again. */
export function cachedSearch({ area, options }: SearchBody): Result {
  const key = JSON.stringify([area, options]);
  if (last?.key === key && Date.now() - last.at < 1_800_000) return last.result;
  const result = search(area, options);
  last = { key, at: Date.now(), result };
  result.catch(() => { if (last?.result === result) last = null; });
  return result;
}
