import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { parquetMetadataAsync, parquetReadObjects, type FileMetaData } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { address, findLeads, type Place } from "./classify";
import { STATES } from "./lists";
import type { Area, City, Options } from "./types";

/** A problem worth showing to the person as it is. */
export class FinderError extends Error {}

const BUCKET = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/";
const COLUMNS = [
  "id", "names", "bbox", "taxonomy", "brand", "confidence", "operating_status",
  "websites", "emails", "socials", "phones", "addresses",
];
const FOOTER = 4_000_000; // the files' indexes are about 3 MB
const PARALLEL = 4;

async function get(url: string, range?: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: range ? { Range: range } : {}, signal: AbortSignal.timeout(60_000), cache: "no-store" });
      if (r.ok) return r;
      if (attempt >= 3 || (r.status < 500 && r.status !== 429)) throw new FinderError("The business data source refused the request. Please try again later.");
    } catch (e) {
      if (e instanceof FinderError) throw e;
      if (attempt >= 3) throw new FinderError("Could not reach the business data. Please try again.");
    }
    await new Promise((done) => setTimeout(done, 400 * attempt));
  }
}

function remoteFile(key: string, byteLength: number) {
  return {
    byteLength,
    slice: async (start: number, end = byteLength) => (await get(BUCKET + key, `bytes=${start}-${end - 1}`)).arrayBuffer(),
  };
}

async function inParallel<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i]);
    }
  }));
  return out;
}

// ---------- where each block of places is ----------

/** File number, first row, rows, west, east, south, north. */
type Block = [file: number, start: number, rows: number, w: number, e: number, s: number, n: number];
type Index = { files: [key: string, size: number][]; blocks: Block[] };
let index: Promise<Index> | null = null;

/**
 * The dataset is sorted by location, so a city search needs only a handful of blocks.
 * Overture deletes old releases after a couple of months, so the newest is looked up daily.
 */
let indexedAt = 0;
function placeIndex() {
  if (!index || Date.now() - indexedAt > 86_400_000) {
    indexedAt = Date.now();
    index = buildIndex();
    index.catch(() => { index = null; });
  }
  return index;
}

async function buildIndex(): Promise<Index> {
  const listing = await (await get(BUCKET + "?list-type=2&prefix=release/&delimiter=/")).text();
  const release = [...listing.matchAll(/<Prefix>release\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1]).sort().pop();
  if (!release) throw new FinderError("Could not find a current business data release.");

  const cache = path.join(tmpdir(), "no-website-finder", `blocks-${release}.json`);
  try {
    return JSON.parse(await readFile(/* turbopackIgnore: true */ cache, "utf8"));
  } catch { /* not cached yet */ }

  const xml = await (await get(`${BUCKET}?list-type=2&prefix=release/${release}/theme=places/type=place/`)).text();
  const files = [...xml.matchAll(/<Key>([^<]+\.parquet)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)].map((m): [string, number] => [m[1], Number(m[2])]);
  const parts = await inParallel(files.map((f, i) => [f, i] as const), PARALLEL, async ([[key, size], i]) => {
    const meta = await parquetMetadataAsync(remoteFile(key, size), { initialFetchSize: FOOTER });
    let start = 0;
    return meta.row_groups.map((g): Block => {
      const range = (name: string) => {
        const s = g.columns.find((c) => c.meta_data?.path_in_schema.join(".") === name)?.meta_data?.statistics;
        return [Number(s?.min_value ?? s?.min ?? -Infinity), Number(s?.max_value ?? s?.max ?? Infinity)];
      };
      const rows = Number(g.num_rows);
      const block: Block = [i, start, rows, ...(range("bbox.xmin") as [number, number]), ...(range("bbox.ymin") as [number, number])];
      start += rows;
      return block;
    });
  });
  const built = { files, blocks: parts.flat() };
  if (!built.blocks.length) throw new FinderError("The newest business data release is empty.");
  try {
    await mkdir(path.dirname(cache), { recursive: true });
    await writeFile(`${cache}.${process.pid}`, JSON.stringify(built));
    await rename(`${cache}.${process.pid}`, cache);
  } catch { /* a read-only disk only means slower starts */ }
  return built;
}

/** Yield every place in a box, one block at a time to keep memory low. */
async function* readPlaces([w, e, s, n]: number[]): AsyncGenerator<Place> {
  const { files, blocks } = await placeIndex();
  const hits = blocks.filter((b) => b[4] >= w && b[3] <= e && b[6] >= s && b[5] <= n);
  const limit = Number(process.env.MAX_PLACES ?? 600_000);
  if (limit && hits.reduce((sum, b) => sum + b[2], 0) > limit) {
    throw new FinderError("That area is too big for the website. Try a smaller radius or a single city.");
  }
  for (const fileNo of new Set(hits.map((b) => b[0]))) {
    const [key, size] = files[fileNo];
    const file = remoteFile(key, size);
    const metadata: FileMetaData = await parquetMetadataAsync(file, { initialFetchSize: FOOTER });
    const mine = hits.filter((b) => b[0] === fileNo);
    const read = (b: Block) => parquetReadObjects({
      file, metadata, compressors, columns: COLUMNS, rowStart: b[1], rowEnd: b[1] + b[2],
    }) as Promise<unknown> as Promise<Place[]>;
    for (let i = 0; i < mine.length; i += PARALLEL) {
      for (const rows of await Promise.all(mine.slice(i, i + PARALLEL).map(read))) {
        for (const p of rows) {
          if (p.bbox.xmin >= w && p.bbox.xmin <= e && p.bbox.ymin >= s && p.bbox.ymin <= n) yield p;
        }
      }
    }
  }
}

// ---------- cities ----------

type CityRow = [name: string, state: string, county: string, lat: number, lon: number, population: number];
let cityRows: Promise<CityRow[]> | null = null;

function cities() {
  const file = process.env.CITIES_FILE ?? path.join(/* turbopackIgnore: true */ process.cwd(), "data", "cities.json.gz");
  cityRows ??= readFile(/* turbopackIgnore: true */ file).then((b) => JSON.parse(gunzipSync(b).toString("utf8")));
  return cityRows;
}

export async function suggestCities(query: string, limit = 8): Promise<City[]> {
  const [name = "", state = ""] = query.split(",").map((s) => s.trim().toLowerCase());
  if (name.length < 2) return [];
  const hits: CityRow[] = [];
  for (const c of await cities()) { // already sorted by population
    if (state && !c[1].toLowerCase().startsWith(state) && !STATES[c[1]].toLowerCase().startsWith(state)) continue;
    if (c[0].toLowerCase().startsWith(name) && hits.push(c) >= limit) break;
  }
  return hits.map(([name, state, county, lat, lon]) => ({ name, state, county, lat, lon }));
}

/** The next city for the autopilot: the biggest one it hasn't covered, leaving out those too big for one search. */
export async function nextCity(skip: string[]) {
  const seen = new Set(skip);
  for (const [name, state, , lat, lon, population] of await cities()) {
    const label = `${name}, ${state}`;
    if (population < 5000) return null;
    if (population <= 400_000 && !seen.has(label)) return { label, lat, lon, radius: 10 };
  }
  return null;
}

// ---------- search ----------

function miles(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 7917.5 * Math.asin(Math.sqrt(Math.min(1, h)));
}

async function* placesIn(area: Area): AsyncGenerator<Place> {
  if ("state" in area) {
    const towns = (await cities()).filter((c) => c[1] === area.state);
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [, , , lat, lon] of towns) {
      box[0] = Math.min(box[0], lon - 0.25); box[1] = Math.max(box[1], lon + 0.25);
      box[2] = Math.min(box[2], lat - 0.25); box[3] = Math.max(box[3], lat + 0.25);
    }
    for await (const p of readPlaces(box)) if (address(p).state === area.state) yield p;
    return;
  }
  const { lat, lon, radius } = area;
  const dy = radius / 69;
  const dx = dy / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  for await (const p of readPlaces([lon - dx, lon + dx, lat - dy, lat + dy])) {
    if (miles(lat, lon, p.bbox.ymin, p.bbox.xmin) <= radius && address(p).us) yield p;
  }
}

export const search = (area: Area, options: Options) => findLeads(placesIn(area), options);
