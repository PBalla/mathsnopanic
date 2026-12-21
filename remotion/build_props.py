#!/usr/bin/env python3
"""timeline.json (from engine synth) -> public/timeline.json with per-word times for captions and anchors."""
import json, sys
tl = json.load(open(sys.argv[1]))
def line_words(l):
    ws = l["text"].split()
    wt = [len(x) + 1.5 + (3 if x[-1] == "," else 0) + (5 if x[-1] in ".?!" else 0) for x in ws]
    tot = sum(wt); t = l["start"]; d = l["end"] - l["start"]; out = []
    for x, v in zip(ws, wt):
        dt = d * v / tot; out.append({"t0": round(t, 3), "t1": round(t + dt, 3), "w": x}); t += dt
    return out
out = {"total": tl["total"], "scenes": tl["scenes"],
       "lines": [dict(l, words=line_words(l)) for l in tl["lines"]]}
json.dump(out, open(sys.argv[2], "w"), indent=1)
