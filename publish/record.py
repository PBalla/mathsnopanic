#!/usr/bin/env python3
"""Append a published draft to content/published.json (run by the GitHub Action after posting)."""
import json, sys, os, datetime
d = json.load(open(sys.argv[1]))
res = json.load(open("post_result.json")) if os.path.exists("post_result.json") else {}
spec = json.load(open(f"specs/{d['id']}.json"))
main_visuals = [e["type"] for sc in spec["scenes"] for e in sc.get("show", []) if e["type"] not in ("title", "text", "pill", "cta", "spacer")]
log = json.load(open("content/published.json"))
log.append({"id": d["id"], "title": d["title"], "date": datetime.date.today().isoformat(),
            "visuals": sorted(set(main_visuals)), "theme": spec.get("theme", "neon"), "answer": d.get("answer", ""), "challenge": spec.get("meta", {}).get("challenge_type", ""), "result": res.get("results", res)})
json.dump(log, open("content/published.json", "w"), indent=1, ensure_ascii=False)
print("recorded", d["id"])
