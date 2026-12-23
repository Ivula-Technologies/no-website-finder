"""Rebuild data/cities.json.gz from the newest Overture release. Rarely needed."""
import gzip
import json

import pyarrow.compute as pc
import pyarrow.dataset as ds

import finder

source = f"{finder.BUCKET}/release/{finder._latest_release()}/theme=divisions/type=division/"
table = ds.dataset(source, filesystem=finder._filesystem(), format="parquet").to_table(
    columns=["names", "region", "population", "bbox", "hierarchies"],
    filter=(pc.field("country") == "US") & (pc.field("subtype") == "locality"))
cities = []
for r in table.to_pylist():
    state = (r["region"] or "")[-2:]
    if state not in finder.STATES or not r["names"]["primary"]:
        continue
    county = next((h["name"] for h in (r["hierarchies"] or [[]])[0] if h["subtype"] == "county"), "")
    cities.append([r["names"]["primary"], state, county or "", round(r["bbox"]["ymin"], 4),
                   round(r["bbox"]["xmin"], 4), r["population"] or 0])
cities.sort(key=lambda c: -c[5])
finder.CITIES.write_bytes(gzip.compress(json.dumps(cities).encode(), 9, mtime=0))
print(f"{len(cities):,} towns and cities saved")
