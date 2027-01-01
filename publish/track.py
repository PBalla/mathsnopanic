#!/usr/bin/env python3
"""Check what really happened to every post, and collect views (run daily by .github/workflows/track.yml; read-only in Buffer).

    python3 publish/track.py             # update content/published.json, content/metrics.json and content/report.md
    python3 publish/track.py --dry-run   # print the changes, write nothing

1. Statuses: post.py can only confirm posts that go out at once. A YouTube post scheduled for later is confirmed here.
   A post that failed, or is over 2 h late, is written to published.json and listed in the report.
   NEW problems also make the run fail (exit 3, after saving), so GitHub tells the repo owner.
2. Views: Buffer refreshes metrics daily. metrics.json keeps the latest numbers of every post, manual re-posts included.
3. report.md: problems, videos missing on YouTube, views per format, and what to re-post on the Tuesday gap day.
Shorts sent straight to YouTube (publish/youtube.py) are checked there, and so are Shorts uploaded by hand under the same title.
Env: BUFFER_API_KEY, YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. Uses the list query (50 posts per request), so a run costs a handful of the plan's API requests.
"""
import datetime, json, os, statistics, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import post as buf, youtube as yt

LOG, METRICS, REPORT = "content/published.json", "content/metrics.json", "content/report.md"
LATE = datetime.timedelta(hours=2)
SERVICES = ("youtube", "instagram", "tiktok")
QUERY = """query($first: Int, $after: String, $input: PostsInput!) { posts(first: $first, after: $after, input: $input) {
  edges { node { id status dueAt sentAt channelService text error { message } metrics { type value } metricsUpdatedAt } }
  pageInfo { hasNextPage endCursor } } }"""

def fetch(max_pages=20):
    org, chans = buf.org_and_channels()
    ids = [c["id"] for c in chans if c["service"].lower() in SERVICES]
    out, after = [], None
    for _ in range(max_pages):
        r = buf.gql(QUERY, {"first": 50, "after": after, "input": {"organizationId": org, "filter": {"channelIds": ids}}})["posts"]
        out += [e["node"] for e in r.get("edges") or []]
        if not r["pageInfo"]["hasNextPage"]: break
        after = r["pageInfo"]["endCursor"]
    return [n for n in out if str(n["status"]).lower() != "draft"]

def direct(log, now):
    """YouTube without Buffer. Returns (new problems, metrics of the videos Buffer does not know). Never stops the run."""
    new, out = [], {}
    if not yt.configured(): return new, out
    try:
        known = {e["result"]["youtube"]["video_id"]: e for e in log if e.get("result", {}).get("youtube", {}).get("video_id")}
        found = {**yt.recent(pages=2)}; found.update(yt.videos([v for v in known if v not in found]))
    except Exception as x:
        return [f"YouTube check: {x}"], out
    title = {e["title"].strip(): e for e in log}
    for vid, e in known.items():
        r = e["result"]["youtube"]; before = r.get("status"); r["status"], err = yt.state(found.get(vid))
        if err: r["error"] = err
        else: r.pop("error", None)
        if r["status"] == "error" and before != "error": new.append(f"{e['id']} on youtube: {err}")
    for vid, v in found.items():
        e = known.get(vid) or title.get(v["snippet"]["title"].strip())
        if not e or yt.state(v)[0] != "sent": continue
        n = v.get("statistics", {})
        out[f"yt:{vid}"] = {"video": e["id"], "service": "youtube", "repost": False, "sent_at": v["snippet"]["publishedAt"], "updated_at": buf_iso(now),
                            "metrics": {k: float(n[s]) for k, s in (("views", "viewCount"), ("reactions", "likeCount"), ("comments", "commentCount")) if s in n}}
    return new, out

def buf_iso(t): return t.strftime("%Y-%m-%dT%H:%M:%S.000Z")

def update_statuses(log, posts, now):
    """Write the real status into published.json entries. Returns (problems not recorded before, ids now confirmed everywhere)."""
    by_id, new, done = {n["id"]: n for n in posts}, [], []
    for e in log:
        was = [r.get("status") for r in e.get("result", {}).values()]
        for svc, r in e.get("result", {}).items():
            n = by_id.get((r.get("post") or {}).get("id"))
            if not n: continue
            st, before = str(n["status"]).lower(), r.get("status")
            due = buf.parse(n["dueAt"]) if n.get("dueAt") else None
            if st not in ("sent", "error") and due and now > due + LATE: st = "late"
            r["status"] = st
            if st == "error": r["error"] = n.get("error") or r.get("error")
            else: r.pop("error", None)
            if st in ("error", "late") and before != st and (due is None or now - due < datetime.timedelta(days=4)):
                new.append(f"{e['id']} on {svc}: {st} {(n.get('error') or {}).get('message', '')}".strip())
        res = e.get("result", {}); is_ = [r.get("status") for r in res.values()]
        if is_ != was and set(res) >= set(SERVICES) and set(is_) == {"sent"}: done.append(e["id"])
    return new, done

def collect(log, posts):
    """Latest numbers per Buffer post. A post Prav made by hand is matched to its video by text and marked as a re-post."""
    vid = {(r.get("post") or {}).get("id"): e["id"] for e in log for r in e.get("result", {}).values()}
    text = {n["text"][:60]: vid[n["id"]] for n in posts if n["id"] in vid and n.get("text")}
    out = {}
    for n in posts:
        if str(n["status"]).lower() != "sent": continue
        svc = str(n["channelService"]).lower(); t = n.get("text") or ""
        out[n["id"]] = {"video": vid.get(n["id"]) or text.get(t[:60]), "service": svc, "repost": n["id"] not in vid,
                        "sent_at": n.get("sentAt"), "updated_at": n.get("metricsUpdatedAt"),
                        "metrics": {m["type"]: m["value"] for m in n.get("metrics") or []}}
    return out

def report(log, metrics, now):
    age = lambda m: (now - buf.parse(m["sent_at"])).days if m.get("sent_at") else 0
    seen = lambda m: m["metrics"].get("views")
    on = {(m["video"], m["service"]) for m in metrics.values()}
    L = ["# Shorts report", "", f"Updated {now:%Y-%m-%d %H:%M} UTC by `publish/track.py`. Do not edit.", "", "## Problems (last 4 days)"]
    bad = [f"- `{e['id']}` on {s}: {r['status']}" for e in log for s, r in e.get("result", {}).items()
           if r.get("status") in ("error", "late") and (e["id"], s) not in on
           and (now.date() - datetime.date.fromisoformat(e["date"])).days <= 4]
    L += bad or ["None."]
    missing = [e["id"] for e in log if (e["id"], "youtube") not in on and e["result"].get("youtube", {}).get("status") not in ("scheduled", "sending")]
    L += ["", "## Never reached YouTube"] + ([f"- `{v}`" for v in missing] or ["None."])
    fmt = {e["id"]: e.get("format") for e in log}
    base, rows = {}, {}
    for s in SERVICES:                                       # only videos at least 3 days old: younger ones are still collecting views
        ms = [m for m in metrics.values() if m["service"] == s and not m["repost"] and seen(m) is not None and age(m) >= 3]
        if ms: base[s] = statistics.median(seen(m) for m in ms)
        for m in ms:
            if fmt.get(m["video"]): rows.setdefault(fmt[m["video"]], {}).setdefault(s, []).append(seen(m))
    L += ["", "## Median views per format (videos 3+ days old)", "", "| format | " + " | ".join(SERVICES) + " |", "|---" * 4 + "|"]
    cell = lambda v: f"{statistics.median(v):.0f} (n={len(v)})" if v else "-"
    L += [f"| {f} | " + " | ".join(cell(r.get(s)) for s in SERVICES) + " |" for f, r in sorted(rows.items())]
    L += ["| all videos | " + " | ".join(f"{base[s]:.0f}" if s in base else "-" for s in SERVICES) + " |", "",
          "Under about 5 videos per format, a difference is probably chance."]
    reposted = {m["video"] for m in metrics.values() if m["repost"]}
    score = {}
    for m in metrics.values():
        if m["video"] and not m["repost"] and age(m) >= 7 and seen(m) is not None and base.get(m["service"]):
            score.setdefault(m["video"], []).append(seen(m) / base[m["service"]])
    weak = sorted((statistics.mean(v), k) for k, v in score.items() if k not in reposted and k not in missing)
    L += ["", "## Tuesday re-post ideas"] + [f"- `{v}`: never reached YouTube" for v in missing if v not in reposted][:3]
    L += [f"- `{k}`: {x:.0%} of the usual views" for x, k in weak[:3] if x < 1]
    num = lambda m, k: f"{m['metrics'][k]:.0f}" if k in m["metrics"] else "?"
    L += ["", "## Every post (views / reactions / comments; ↻ = re-post by hand, ? = not reported)", "", "| video | " + " | ".join(SERVICES) + " |", "|---" * 4 + "|"]
    for e in reversed(log):
        cells = [", ".join(("↻ " if m["repost"] else "") + " / ".join(num(m, k) for k in ("views", "reactions", "comments"))
                           for m in metrics.values() if m["video"] == e["id"] and m["service"] == s) or "-" for s in SERVICES]
        L.append(f"| {e['id']} | " + " | ".join(cells) + " |")
    return "\n".join(L) + "\n"

def everywhere(e): res = e.get("result", {}); return set(res) >= set(SERVICES) and {r.get("status") for r in res.values()} == {"sent"}

def main():
    dry = "--dry-run" in sys.argv; now = datetime.datetime.now(datetime.timezone.utc)
    log, posts = json.load(open(LOG)), fetch()
    print(f"{len(posts)} posts in Buffer, {sum(bool(n.get('metrics')) for n in posts)} with metrics")
    was = {e["id"] for e in log if everywhere(e)}
    new, _ = update_statuses(log, posts, now); metrics = collect(log, posts)
    bad, mine = direct(log, now); new += bad
    have = {m["video"] for m in metrics.values() if m["service"] == "youtube"}
    metrics.update({k: m for k, m in mine.items() if m["video"] not in have})                # Buffer's own YouTube posts stay as they are
    done = [e["id"] for e in log if everywhere(e) and e["id"] not in was]; text = report(log, metrics, now)
    if dry:
        print(text)
        for s in SERVICES: print(s, "metric types:", sorted({k for m in metrics.values() if m["service"] == s for k in m["metrics"]}))
    else:
        json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)
        json.dump(metrics, open(METRICS, "w"), indent=1, ensure_ascii=False, sort_keys=True)
        open(REPORT, "w").write(text)
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a") as fh: fh.write(f"done={' '.join(done)}\n")
    for p in new: print(f"::error::{p}")
    sys.exit(3 if new and not dry else 0)

if __name__ == "__main__": main()
