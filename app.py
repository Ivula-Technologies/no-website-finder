"""Run with: python app.py   (opens http://localhost:8765)"""
import json
import os
import re
import threading
import webbrowser
from collections import OrderedDict

from flask import Flask, Response, abort, jsonify, request

import auth
import export
import finder
import webcheck

app = Flask(__name__, static_folder="static")
auth.init(app)
PORT = int(os.environ.get("PORT", 8765))
SEARCHES = OrderedDict()  # search -> (leads, stats)
KEEP = 1 if finder.MAX_PLACES else 5  # servers with a size limit are short of memory
PREVIEW = 1000


@app.errorhandler(finder.FinderError)
def finder_error(e):
    return jsonify(error=str(e)), 502


@app.errorhandler(OSError)
def network_error(e):
    app.logger.exception("data source failed")
    return jsonify(error="Could not reach the business data. Check your internet connection "
                         "and try again."), 502


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/api/options")
def options():
    return jsonify(states=finder.STATES, types=list(finder.BUSINESS_TYPES))


@app.get("/api/cities")
def city_list():
    return jsonify([dict(zip(("name", "state", "county", "lat", "lon"), c))
                    for c in finder.suggest_cities(request.args.get("q", ""))])


def _run(q):
    """Return (label, leads, stats) for a search, reusing a recent identical one.

    The page sends its search along with every download. A hosted copy may answer from
    a different server each time, so it has to be able to redo the search.
    """
    try:
        if q.get("state"):
            label = finder.STATES[q["state"]]
            area = {"state": q["state"]}
        else:
            area = {"lat": float(q["lat"]), "lon": float(q["lon"]),
                    "radius": min(100.0, max(1.0, float(q["radius"])))}
            label = str(q.get("label", "area"))
        options = {"types": sorted(t for t in q.get("types", []) if t in finder.BUSINESS_TYPES),
                   "need_phone": bool(q.get("need_phone")), "need_email": bool(q.get("need_email")),
                   "min_confidence": float(q.get("min_confidence", 0.5))}
    except (AttributeError, KeyError, TypeError, ValueError):
        raise BadSearch from None
    key = json.dumps([area, options], sort_keys=True)
    if key not in SEARCHES:
        SEARCHES[key] = finder.search(area, **options)
        while len(SEARCHES) > KEEP:
            SEARCHES.popitem(last=False)
    return (label, *SEARCHES[key])


class BadSearch(Exception):
    pass


@app.errorhandler(BadSearch)
def bad_search(e):
    return jsonify(error="Pick a city from the list, or a state."), 400


@app.post("/api/search")
def search():
    _, leads, stats = _run(request.get_json())
    return jsonify(stats=stats, leads=leads[:PREVIEW])


@app.post("/api/check")
def check():
    """Return the leads in this batch that turn out to have a website, as {id: domain}."""
    body = request.get_json()
    if body.get("first") and not webcheck.online():
        return jsonify(error="The app can't open websites right now, so nothing was checked."), 502
    batch = [{k: str(x.get(k, "")) for k in ("id", "name", "phone", "city")} for x in body["leads"][:20]]
    return jsonify(found={x["id"]: d for x, d in zip(batch, webcheck.check_many(batch)) if d})


@app.post("/api/export/<kind>")
def download(kind):
    body = request.get_json()
    label, leads, _ = _run(body["search"])
    exclude = set(body.get("exclude", []))
    leads = [x for x in leads if x["id"] not in exclude]
    if kind == "xlsx":
        data = export.to_xlsx(leads)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    elif kind == "csv":
        data, mime = ("\ufeff" + export.to_text(leads, ",")).encode(), "text/csv; charset=utf-8"
    elif kind == "tsv":
        data, mime = export.to_text(leads, "\t").encode(), "text/plain; charset=utf-8"
    else:
        abort(404)
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-") or "area"
    # Sent in pieces because Vercel caps ordinary responses at 4.5 MB.
    chunks = (data[i:i + 65536] for i in range(0, len(data), 65536))
    return Response(chunks, mimetype=mime, headers={
        "Content-Disposition": f'attachment; filename="no-website-leads-{slug}.{kind}"'})


if __name__ == "__main__":
    print(f"\n  No Website Finder is running: http://localhost:{PORT}\n  Close this window to stop it.\n")
    if not os.environ.get("NO_BROWSER"):
        threading.Timer(1, webbrowser.open, [f"http://localhost:{PORT}"]).start()
    app.run(host="127.0.0.1", port=PORT, threaded=True)
