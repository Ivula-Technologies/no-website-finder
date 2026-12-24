"use client";

let token: () => Promise<string | null> = async () => null;
/** Set once signed in, so every request carries the sign-in token. */
export const setTokenSource = (source: typeof token) => { token = source; };

/** Calls one of the app's own routes, and turns failures into messages worth showing. */
export async function call(url: string, body?: unknown): Promise<Response> {
  let r: Response;
  try {
    const t = await token();
    const headers: Record<string, string> = t ? { Authorization: `Bearer ${t}` } : {};
    r = await fetch(url, body === undefined ? { headers }
      : { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Could not reach the app. Check your connection and try again.");
  }
  if (r.ok) return r;
  const { error } = await r.json().catch(() => ({ error: "" }));
  throw new Error(error || (r.status === 504 ? "That took too long. Try a smaller radius." : "Something went wrong. Please try again."));
}

export async function download(kind: "xlsx" | "csv", body: unknown) {
  const r = await call(`/api/export/${kind}`, body);
  const url = URL.createObjectURL(await r.blob());
  const name = /filename="(.+?)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `leads.${kind}`;
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Copy as text that pastes into Google Sheets. */
export async function copyForSheets(body: unknown) {
  // Safari only allows the copy if the clipboard is claimed before the data arrives.
  const text = call("/api/export/tsv", body).then((r) => r.blob()).then((b) => new Blob([b], { type: "text/plain" }));
  text.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
}
