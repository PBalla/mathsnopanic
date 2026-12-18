#!/usr/bin/env python3
"""Record a publish run in content/published.json (run by the GitHub Action after posting, even if a platform failed).
A re-post of an id that is already recorded (e.g. platforms=youtube) updates that entry instead of adding a new one."""
import json, sys, os, datetime
d = json.load(open(sys.argv[1]))
res = json.load(open("post_result.json")) if os.path.exists("post_result.json") else {}
if not res: sys.exit("no post_result.json: nothing was posted")
spec = json.load(open(f"specs/{d['id']}.json"))
main_visuals = [e["type"] for sc in spec["scenes"] for e in sc.get("show", []) if e["type"] not in ("title", "text", "pill", "cta", "spacer")]
log = json.load(open("content/published.json"))
entry = next((e for e in log if e["id"] == d["id"]), None)
if entry is None:
    entry = {"id": d["id"], "title": d["title"], "date": datetime.date.today().isoformat(),
             "visuals": sorted(set(main_visuals)), "theme": spec.get("theme", "neon"), "answer": d.get("answer", ""),
             "challenge": spec.get("meta", {}).get("challenge_type", ""), "result": {}}
    log.append(entry)
entry.setdefault("result", {}).update(res.get("results", {}))
if res.get("youtube_at"): entry["youtube_at"] = res["youtube_at"]
json.dump(log, open("content/published.json", "w"), indent=1, ensure_ascii=False)
print("recorded", d["id"], sorted(res.get("results", {})))
