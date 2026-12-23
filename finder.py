"""Find US businesses with no website, using the free Overture Maps places dataset."""
import gzip
import json
import math
import os
import re
import tempfile
import threading
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq

BUCKET = "overturemaps-us-west-2"
# Hosts like Vercel only allow writing to the temp folder.
CACHE = (Path(tempfile.gettempdir()) if os.environ.get("VERCEL") else Path(__file__).parent) / ".cache"

CITIES = Path(__file__).parent / "data" / "cities.json.gz"
WORKERS = int(os.environ.get("WORKERS", 8))  # blocks downloaded at once
# Refuse searches over this many places, for servers with little memory. 0 means no limit.
MAX_PLACES = int(os.environ.get("MAX_PLACES", 600_000 if os.environ.get("VERCEL") else 0))

STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
    "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana",
    "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon",
    "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia",
    "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}

# Label -> Overture category names; a place matches if any level of its category is listed.
BUSINESS_TYPES = {
    "Restaurants, bars & cafes": {"food_and_drink"},
    "Home services & contractors": {"home_service", "building_or_construction_service"},
    "Auto repair & dealers": {"vehicle_service", "vehicle_dealer"},
    "Hair, nails, spas & beauty": {"personal_or_beauty_service", "wellness_service"},
    "Shops & stores": {"shopping"},
    "Health & dental practices": {"health_care"},
    "Legal, accounting & insurance": {"legal_service", "financial_service"},
    "Real estate": {"real_estate_service"},
    "Pet services": {"animal_or_pet_service"},
    "Gyms & fitness": {"sport_or_fitness_facility", "sport_or_recreation_club"},
    "Child care & tutoring": {"child_care_and_day_care", "tutoring_service"},
    "Events & parties": {"event_or_party_service", "event_venue"},
    "Farms & agriculture": {"agricultural_service"},
    "Lodging": {"lodging"},
}

# Not small businesses that would buy a website.
EXCLUDED = {
    "place_of_worship", "religious_organization", "historic_site", "memorial_site",
    "geographic_entities", "park", "recreational_trail_or_path", "sport_field", "sport_court",
    "skate_park", "sport_league", "community_and_government", "school", "campus_building",
    "college_university", "library", "hospital", "atm", "bank_or_credit_union",
    "ev_charging_station", "parking", "airport", "rail_facility_or_service",
    "stadium_arena", "emergency_or_urgent_care_facility",
}

# A link to one of these is a profile page, not the business's own website.
PROFILE_HOSTS = {
    "facebook.com", "fb.com", "fb.me", "instagram.com", "linktr.ee", "twitter.com", "x.com",
    "tiktok.com", "youtube.com", "linkedin.com", "pinterest.com", "yelp.com", "yellowpages.com",
    "nextdoor.com", "maps.google.com", "goo.gl", "g.page", "business.site", "tripadvisor.com",
    "foursquare.com", "wa.me", "beacons.ai", "mapquest.com",
}

PERSONAL_EMAIL = set("""gmail.com googlemail.com yahoo.com ymail.com rocketmail.com aol.com aim.com
hotmail.com outlook.com live.com msn.com icloud.com me.com mac.com mail.com proton.me protonmail.com
gmx.com zoho.com comcast.net att.net bellsouth.net sbcglobal.net verizon.net cox.net charter.net
spectrum.net earthlink.net frontier.com frontiernet.net windstream.net centurylink.net centurytel.net
embarqmail.com optonline.net optimum.net roadrunner.com rr.com twc.com suddenlink.net juno.com
netzero.net netzero.com tds.net q.com swbell.net pacbell.net ameritech.net epbfi.com mchsi.com
hughes.net cableone.net wowway.com rcn.com ptd.net tampabay.rr.com cfl.rr.com hawaii.rr.com""".split())

CHAINS = """mcdonalds starbucks subway burgerking wendys tacobell pizzahut dominos papajohns kfc
chickfila dunkin sonicdrivein arbys popeyes littlecaesars walmart target walgreens cvs riteaid
dollargeneral dollartree familydollar homedepot lowes autozone oreillyauto advanceauto napaauto
uhaul uspostoffice fedex theupsstore upsaccesspoint hertz enterpriserent budgetcarrental
avis alamorent statefarm allstate edwardjones ameriprise hrblock jacksonhewitt libertytax
westernunion moneygram redbox coinstar libertyx bluerhino blinkcharging shell exxon chevron
circlek speedway 7eleven greatclips supercuts sportclips jiffylube valvoline goodyear firestone
gamestop tmobile verizon attstore metrobyt boostmobile cricketwireless farmersinsurance
erieinsurance kellerwilliams remax century21 coldwellbanker regus labcorp questdiagnostics
snapontools mactools matcotools primerica""".lower().split()

FIELDS = [
    ("name", "Business name", 34), ("category", "Type", 24), ("phone", "Phone", 17),
    ("email", "Email", 32), ("social", "Social page", 42), ("address", "Address", 32),
    ("city", "City", 18), ("state", "State", 7), ("zip", "ZIP", 9),
    ("web_status", "Website status", 22), ("search_url", "Google it", 12),
    ("confidence", "Listing confidence", 11),
]
# Only these values are downloaded, out of about 55 per place.
COLUMNS = ["id", "names.primary", "bbox.xmin", "bbox.ymin", "taxonomy.hierarchy.list.element",
           "brand.wikidata", "brand.names.primary", "confidence", "operating_status",
           *(f"{c}.list.element" for c in ("websites", "emails", "socials", "phones")),
           *(f"addresses.list.element.{c}" for c in ("freeform", "locality", "postcode", "region", "country"))]


class FinderError(Exception):
    """A problem worth showing to the user as is."""


# ---------- data access ----------

_lock = threading.Lock()
_state = {}


def _filesystem():
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or None
    return pafs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=proxy,
                             connect_timeout=15, request_timeout=60)


def _latest_release():
    # Overture deletes old releases after a couple of months, so never hard-code one.
    url = f"https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/"
    with urllib.request.urlopen(url, timeout=30) as r:
        found = re.findall(r"<Prefix>release/(\d{4}-\d\d-\d\d\.\d+)/</Prefix>", r.read().decode())
    if not found:
        raise FinderError("Could not find a current Overture Maps release.")
    return max(found)


def _place_blocks():
    """Where each block of places is: [file, block number, rows, west, east, south, north].

    The dataset is sorted by location, so a city search only needs a handful of blocks.
    Reading just those keeps memory low enough for shared hosting.
    """
    with _lock:
        if "blocks" in _state:
            return _state["blocks"]
        release = _latest_release()
        path = CACHE / f"blocks-{release}.json"
        if path.exists():
            blocks = json.loads(path.read_text())
        else:
            fs = _filesystem()
            folder = pafs.FileSelector(f"{BUCKET}/release/{release}/theme=places/type=place/")
            files = sorted(f.path for f in fs.get_file_info(folder) if f.path.endswith(".parquet"))
            with ThreadPoolExecutor(min(WORKERS, 4)) as pool:
                blocks = [b for part in pool.map(lambda f: _file_blocks(fs, f), files) for b in part]
            if not blocks:
                raise FinderError("The Overture Maps release has no places in it.")
            _save(path, blocks)
        _state["blocks"] = blocks
        return blocks


def _file_blocks(fs, file):
    meta = pq.read_metadata(file, filesystem=fs)
    columns = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
    out = []
    for g in range(meta.num_row_groups):
        group = meta.row_group(g)
        x = group.column(columns["bbox.xmin"]).statistics
        y = group.column(columns["bbox.ymin"]).statistics
        out.append([file, g, group.num_rows, x.min, x.max, y.min, y.max])
    return out


def _save(path, data):
    """Keep a copy for next time; carry on without one if the disk is read-only."""
    try:
        path.parent.mkdir(exist_ok=True)
        tmp = path.with_suffix(f".{os.getpid()}.tmp")
        tmp.write_text(json.dumps(data))
        tmp.replace(path)
    except OSError:
        pass


def _read_places(w, e, s, n):
    """Yield every place in a box."""
    hits = defaultdict(list)
    total = 0
    for file, g, rows, x0, x1, y0, y1 in _place_blocks():
        if x1 >= w and x0 <= e and y1 >= s and y0 <= n:
            hits[file].append(g)
            total += rows
    if MAX_PLACES and total > MAX_PLACES:
        raise FinderError("That area is too big for the online copy. Try a smaller radius, "
                          "or run the app on your computer for big cities and whole states.")
    fs = _filesystem()
    local = threading.local()

    def read(task):
        file, meta, g = task
        if getattr(local, "file", None) != file:
            local.file = file
            local.reader = pq.ParquetFile(file, filesystem=fs, metadata=meta, pre_buffer=True)
        t = local.reader.read_row_group(g, columns=COLUMNS, use_threads=False)
        t = pa.table({
            "name": pc.struct_field(t["names"], "primary"), "lon": pc.struct_field(t["bbox"], "xmin"),
            "lat": pc.struct_field(t["bbox"], "ymin"),
            "hierarchy": pc.struct_field(t["taxonomy"], "hierarchy"),
            "brand_id": pc.struct_field(t["brand"], "wikidata"),
            "brand_name": pc.struct_field(t["brand"], ["names", "primary"]),
            **{c: t[c] for c in ("id", "websites", "emails", "socials", "phones", "addresses",
                                 "confidence", "operating_status")}})
        x, y = pc.field("lon"), pc.field("lat")
        return t.filter((x >= w) & (x <= e) & (y >= s) & (y <= n))

    with ThreadPoolExecutor(WORKERS) as pool:
        for file, groups in hits.items():
            meta = pq.read_metadata(file, filesystem=fs)
            # A few blocks at a time, so finished ones don't pile up in memory.
            for i in range(0, len(groups), WORKERS * 2):
                for table in pool.map(read, [(file, meta, g) for g in groups[i:i + WORKERS * 2]]):
                    yield from table.to_pylist()


def cities():
    """All US towns and cities: [name, state, county, lat, lon, population], biggest first."""
    if "cities" not in _state:
        with gzip.open(CITIES, "rt", encoding="utf-8") as f:
            _state["cities"] = json.load(f)
    return _state["cities"]


def suggest_cities(query, limit=8):
    name, _, state = query.partition(",")
    name, state = name.strip().lower(), state.strip().lower()
    if len(name) < 2:
        return []
    exact, prefix = [], []
    for c in cities():
        n = c[0].lower()
        if state and not (c[1].lower().startswith(state) or STATES[c[1]].lower().startswith(state)):
            continue
        if n == name:
            exact.append(c)
        elif n.startswith(name):
            prefix.append(c)
    # A big city that starts with the text beats a hamlet that matches it exactly.
    hits = sorted(exact + prefix, key=lambda c: (-c[5], c[0].lower() != name))
    return hits[:limit]


def _miles(lat1, lon1, lat2, lon2):
    a, b = math.radians(lat1), math.radians(lat2)
    h = (math.sin((b - a) / 2) ** 2
         + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 7917.5 * math.asin(math.sqrt(min(1, h)))


def _load(area):
    """Yield raw place rows for {'state': 'TN'} or {'lat', 'lon', 'radius'}."""
    if "state" in area:
        pts = [c for c in cities() if c[1] == area["state"]]
        pad = 0.25
        s, n = min(c[3] for c in pts) - pad, max(c[3] for c in pts) + pad
        w, e = min(c[4] for c in pts) - pad, max(c[4] for c in pts) + pad

        def inside(r):
            return _address(r)[2] == area["state"]
    else:
        lat, lon, radius = area["lat"], area["lon"], area["radius"]
        dy = radius / 69.0
        dx = dy / max(0.1, math.cos(math.radians(lat)))
        s, n, w, e = lat - dy, lat + dy, lon - dx, lon + dx

        def inside(r):
            return (_miles(lat, lon, r["lat"], r["lon"]) <= radius
                    and _is_us(r))
    for r in _read_places(w, e, s, n):
        if inside(r):
            yield r


# ---------- classification ----------

def _is_us(r):
    a = (r["addresses"] or [None])[0]
    return not a or a.get("country") in (None, "US")


def _address(r):
    a = (r["addresses"] or [None])[0] or {}
    if a.get("country") not in (None, "US"):
        return "", "", "", ""
    return (a.get("freeform") or "", a.get("locality") or "", (a.get("region") or "")[-2:].upper(),
            (a.get("postcode") or "")[:5])


def digits(phone):
    d = re.sub(r"\D", "", phone or "")
    return d[-10:] if len(d) >= 10 else ""


def format_phone(phone):
    d = digits(phone)
    return f"({d[:3]}) {d[3:6]}-{d[6:]}" if d else (phone or "")


def key(name):
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())


def host(url):
    h = re.sub(r"^\s*(https?:)?/*", "", (url or "").lower()).split("/")[0].split("?")[0].split(":")[0]
    return h[4:] if h.startswith("www.") else h


def is_profile(url):
    h = host(url)
    return any(h == p or h.endswith("." + p) for p in PROFILE_HOSTS)


def own_site(websites):
    return next((w for w in websites or [] if "." in host(w) and not is_profile(w)), None)


def find_leads(rows, types=(), need_phone=True, need_email=False, min_confidence=0.5):
    """Split raw places into leads. Returns (leads, stats)."""
    wanted = set().union(*(BUSINESS_TYPES[t] for t in types)) if types else None
    site_phones, site_names = set(), set()
    name_places = defaultdict(set)
    candidates, total, stats = [], 0, Counter()
    for r in rows:
        total += 1
        name = (r["name"] or "").strip()
        k = key(name) or name.lower()
        if not name:
            continue
        name_places[k].add(_address(r)[:2])
        if own_site(r["websites"]):
            site_phones.update(digits(p) for p in r["phones"] or [])
            site_names.add(k)
            continue
        stats["no_website"] += 1
        # Drop what we can straight away, so big states fit in memory.
        levels = set(r["hierarchy"] or [])
        if not levels or levels & EXCLUDED:
            stats["not_business"] += 1
        elif wanted and not levels & wanted:
            stats["other_type"] += 1
        elif (r["operating_status"] or "open") != "open" or (r["confidence"] or 0) < min_confidence:
            stats["closed_or_doubtful"] += 1
        else:
            candidates.append((name, k, r))
    site_phones.discard("")

    stats["scanned"] = total
    leads, seen = [], {}
    for name, k, r in candidates:
        if r["brand_id"] or r["brand_name"] or len(name_places[k]) >= 4 or any(k.startswith(c) for c in CHAINS):
            stats["chain"] += 1
            continue
        phones = list(dict.fromkeys(d for d in map(digits, r["phones"] or []) if d))
        emails = list(dict.fromkeys(e.strip().lower() for e in r["emails"] or [] if "@" in e))
        # Same business listed again with a site, or an email on its own domain.
        if (k in site_names or any(p in site_phones for p in phones)
                or any(e.split("@")[-1] not in PERSONAL_EMAIL for e in emails)):
            stats["has_site_elsewhere"] += 1
            continue
        if (need_phone and not phones) or (need_email and not emails):
            stats["no_contact"] += 1
            continue
        profiles = [w for w in r["websites"] or [] if is_profile(w)]
        socials = profiles + [s for s in r["socials"] or [] if s]
        street, city, state, zip_code = _address(r)
        lead = {
            "id": r["id"], "name": name, "category": r["hierarchy"][-1].replace("_", " ").capitalize(),
            "phone": ", ".join(map(format_phone, phones)), "email": ", ".join(emails),
            "social": socials[0] if socials else "", "address": street, "city": city,
            "state": state, "zip": zip_code,
            "web_status": "Social page only" if socials else "None found",
            "confidence": round(r["confidence"] or 0, 2),
        }
        dupes = [seen[x] for x in [*phones, (k, city.lower())] if x in seen]
        if dupes:
            for f in ("email", "social", "address", "zip", "phone"):
                dupes[0][f] = dupes[0][f] or lead[f]
            if dupes[0]["social"]:
                dupes[0]["web_status"] = "Social page only"
            stats["duplicate"] += 1
            continue
        for x in [*phones, (k, city.lower())]:
            seen[x] = lead
        q = urllib.parse.quote_plus(f"{name} {city} {state}")
        lead["search_url"] = f"https://www.google.com/search?q={q}"
        leads.append(lead)
    leads.sort(key=lambda x: (not (x["phone"] and x["email"]), -x["confidence"], x["name"].lower()))
    stats["leads"] = len(leads)
    return leads, dict(stats)


def search(area, **options):
    return find_leads(_load(area), **options)
