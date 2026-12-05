"""Combine the dashboard's JSON files into one feed file, data.json.

Usage: python3 tools/make_feed.py <folder with the json files> <output data.json>
The extension reads this one file. Keep the field names the same as the dashboard files.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

PARTS = ["indicators", "inflation", "peso", "reserves", "brent", "policy",
         "signs", "events", "history", "bands", "score_log"]
REQUIRED_IDS = {"inflation", "core", "peso", "policy_rate", "gir", "import_cover", "brent"}


def main(src, out):
    src = Path(src)
    feed = {"schema": 1, "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
    for name in PARTS:
        rows = json.loads((src / f"{name}.json").read_text(encoding="utf-8"))
        if not isinstance(rows, list) or not rows:
            sys.exit(f"{name}.json must be a non-empty list")
        feed[name] = rows
    ids = {r["id"] for r in feed["indicators"]}
    missing = REQUIRED_IDS - ids
    if missing:
        sys.exit(f"indicators.json is missing: {sorted(missing)}")
    text = json.dumps(feed, ensure_ascii=False, indent=1, allow_nan=False)
    Path(out).write_text(text + "\n", encoding="utf-8")
    print(f"wrote {out} ({len(text)} bytes), generated_at {feed['generated_at']}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
