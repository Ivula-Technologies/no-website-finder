"""Whole-state exports without the browser.

    python bulk.py TN GA          one Excel file per state
    python bulk.py ALL            every state
    python bulk.py TN --email     only businesses with an email address
"""
import argparse
from pathlib import Path

import export
import finder

p = argparse.ArgumentParser(description="Export businesses without websites, one Excel file per state.")
p.add_argument("states", nargs="+", type=str.upper, choices=[*finder.STATES, "ALL"], metavar="STATE")
p.add_argument("--email", action="store_true", help="only businesses with an email address")
p.add_argument("--out", type=Path, default=Path("exports"))
args = p.parse_args()

args.out.mkdir(parents=True, exist_ok=True)
for state in finder.STATES if "ALL" in args.states else args.states:
    leads, stats = finder.search({"state": state}, need_phone=True, need_email=args.email)
    path = args.out / f"no-website-leads-{state}.xlsx"
    path.write_bytes(export.to_xlsx(leads))
    print(f"{state}: {len(leads):,} leads from {stats['scanned']:,} places -> {path}", flush=True)
