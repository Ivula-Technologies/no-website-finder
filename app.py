"""Run with: python app.py   (opens http://localhost:8765)"""
import os
import re
import threading
import webbrowser
from collections import OrderedDict
from uuid import uuid4

from flask import Flask, Response, abort, jsonify, request

import auth
import export
import finder
import webcheck

app = Flask(__name__, static_folder="static")
auth.init(app)
PORT = int(os.environ.get("PORT", 8765))
SEARCHES = OrderedDict()  # id -> (label, leads); only the latest few are kept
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


@app.post("/api/search")
def search():
    q = request.get_json()
    try:
        if q.get("state"):
            if q["state"] not in finder.STATES:
                raise ValueError
            area, label = {"state": q["state"]}, finder.STATES[q["state"]]
        else:
            area = {"lat": float(q["lat"]), "lon": float(q["lon"]),
                    "radius": min(100.0, max(1.0, float(q["radius"])))}
            label = str(q.get("label", "area"))
        types = [t for t in q.get("types", []) if t in finder.BUSINESS_TYPES]
        confidence = float(q.get("min_confidence", 0.5))
    except (KeyError, TypeError, ValueError):
        return jsonify(error="Pick a city from the list, or a state."), 400
    leads, stats = finder.search(area, types=types, need_phone=bool(q.get("need_phone")),
                                 need_email=bool(q.get("need_email")), min_confidence=confidence)
    sid = uuid4().hex
    SEARCHES[sid] = (label, leads)
    while len(SEARCHES) > 5:
        SEARCHES.popitem(last=False)
    return jsonify(id=sid, stats=stats, leads=leads[:PREVIEW])


def _get(sid):
    if sid not in SEARCHES:
        abort(404)
    return SEARCHES[sid]


@app.post("/api/check/<sid>")
def check(sid):
    """Check one batch of leads; drop any that turn out to have a website."""
    label, leads = _get(sid)
    body = request.get_json()
    if body.get("first") and not webcheck.online():
        return jsonify(error="This computer can't open websites right now, so nothing was checked."), 502
    ids = set(body["ids"])
    batch = [x for x in leads if x["id"] in ids]
    found = {x["id"]: site for x, site in zip(batch, webcheck.check_many(batch)) if site}
    leads[:] = [x for x in leads if x["id"] not in found]
    return jsonify(found=found, remaining=len(leads))


@app.get("/download/<sid>.<kind>")
def download(sid, kind):
    label, leads = _get(sid)
    if kind == "xlsx":
        data = export.to_xlsx(leads)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    elif kind == "csv":
        data, mime = "\ufeff" + export.to_text(leads, ","), "text/csv; charset=utf-8"
    elif kind == "tsv":
        return Response(export.to_text(leads, "\t"), mimetype="text/plain")
    else:
        abort(404)
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-") or "area"
    return Response(data, mimetype=mime, headers={
        "Content-Disposition": f'attachment; filename="no-website-leads-{slug}.{kind}"'})


if __name__ == "__main__":
    print(f"\n  No Website Finder is running: http://localhost:{PORT}\n  Close this window to stop it.\n")
    if not os.environ.get("NO_BROWSER"):
        threading.Timer(1, webbrowser.open, [f"http://localhost:{PORT}"]).start()
    app.run(host="127.0.0.1", port=PORT, threaded=True)
