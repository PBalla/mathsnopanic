#!/usr/bin/env python3
"""Post an approved Short to YouTube Shorts, Instagram Reels and TikTok via the Buffer API.

    python3 publish/post.py drafts/<id>.json video.mp4
    python3 publish/post.py --inspect          # print org, channels and relevant enum values

Env: BUFFER_API_KEY; POST_AT_LOCAL (optional "HH:MM" Europe/Dublin: schedule for that time if it is
     still ahead today, otherwise share now); DRY_RUN=1 prints the requests without sending.
YouTube: Buffer's Free plan allows 1 YouTube Short per channel per ROLLING 24 h (failed attempts are treated as
     counting too). So the YouTube post is scheduled for >= YT_GAP_MIN minutes after the last YouTube post, taking
     the later of Buffer's own post list for the channel (includes posts made by hand in Buffer) and
     content/published.json ("youtube_at"); TikTok and Instagram still go out at once.
     YT_GAP_MIN defaults to 1450 (24 h 10 min); set it to 0 on a paid plan.
     Since 2026-12-30 the Free plan refuses automatic YouTube posts, so YT_SCHEDULING defaults to "notification"
     ("Notify Me"): Buffer sends a push to the Buffer phone app and a person finishes the Short in the YouTube app.
     No 24 h spacing then. Set YT_SCHEDULING=automatic on a paid plan.
After posting, each immediate post's final status is polled; a platform that fails makes the run fail.
Docs: https://developers.buffer.com (GraphQL at https://api.buffer.com, uploads at https://uploads.buffer.com)
"""
import base64, datetime, json, os, sys, time
from zoneinfo import ZoneInfo
import requests

API, UPLOADS = "https://api.buffer.com", "https://uploads.buffer.com"
KEY = os.environ.get("BUFFER_API_KEY", "")
DRY = bool(os.environ.get("DRY_RUN"))
H = {"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
SERVICES = {"youtube", "instagram", "tiktok"}

def gql(query, variables=None):
    r = requests.post(API, headers=H, json={"query": query, "variables": variables or {}}, timeout=120)
    try: js = r.json()
    except ValueError: sys.exit(f"Buffer API {r.status_code}: {r.text[:500]}")
    if js.get("errors"): raise RuntimeError(json.dumps(js["errors"])[:2000])
    return js["data"]

def org_and_channels():
    orgs = gql("query { account { organizations { id name } } }")["account"]["organizations"]
    if not orgs: sys.exit("no Buffer organization")
    org = orgs[0]["id"]
    chans = gql("query($o: OrganizationId!) { channels(input: {organizationId: $o}) { id name service isQueuePaused hasActiveMemberDevice } }", {"o": org})["channels"]
    return org, chans

def inspect():
    try:
        sch = gql("{ __schema { queryType { fields { name } } mutationType { fields { name } } } }")["__schema"]
        print("queries:", [f["name"] for f in sch["queryType"]["fields"]])
        print("mutations:", [f["name"] for f in sch["mutationType"]["fields"]])
    except Exception as e: print("schema introspection error:", e)
    org, chans = org_and_channels()
    print("organization:", org)
    for c in chans: print("channel:", c)
    for c in chans:
        if c["service"].lower() == "youtube": print("last YouTube post in Buffer:", buffer_last_youtube(org, c["id"]))
    for t in ("ShareMode", "SchedulingType", "PostType", "AssetStatus", "YoutubePrivacy", "YoutubeLicense"):
        try:
            d = gql('query($n: String!) { __type(name: $n) { name enumValues { name } } }', {"n": t})["__type"]
            print(t, [v["name"] for v in (d or {}).get("enumValues") or []] if d else "(not found)")
        except Exception as e: print(t, "introspection error:", e)

def upload(video, org):
    size = os.path.getsize(video); name = os.path.basename(video)
    b64 = lambda s: base64.b64encode(s.encode()).decode()
    hdr = {"Authorization": f"Bearer {KEY}", "Tus-Resumable": "1.0.0", "Content-Type": "application/offset+octet-stream",
           "Upload-Length": str(size), "Upload-Metadata": f"filename {b64(name)},organizationId {b64(org)}"}
    with open(video, "rb") as fh:
        r = requests.post(f"{UPLOADS}/uploads", headers=hdr, data=fh, timeout=600)
    print("upload:", r.status_code, r.text[:500])
    r.raise_for_status()
    asset = r.json(); aid = asset.get("id") or (asset.get("asset") or {}).get("id")
    if not aid: sys.exit("upload returned no asset id")
    s = str(asset.get("status", "")).lower()
    for _ in range(60):                                   # wait for Buffer to finish processing (up to ~10 min)
        if s and s not in ("pending", "processing", "uploading", "queued"): break
        time.sleep(10)
        s = asset_status(aid, org); print("asset status:", s)
    if s in ("failed", "error"): sys.exit("Buffer could not process the video")
    return aid

def asset_status(aid, org):
    v = {"i": {"ids": [aid], "organizationId": org}}
    for q in ("query($i: AssetsInput!) { assets(input: $i) { edges { node { id status } } } }",
              "query($i: AssetsInput!) { assets(input: $i) { nodes { id status } } }"):
        try:
            a = gql(q, v)["assets"]
            items = [e["node"] for e in a["edges"]] if "edges" in a else a["nodes"]
            return (items[0]["status"] if items else "").lower()
        except Exception as e: last = e
    print("status query failed:", last); return "processing"

def when():
    at = os.environ.get("POST_AT_LOCAL", "").strip()
    if not at: return "shareNow", None
    tz = ZoneInfo("Europe/Dublin"); now = datetime.datetime.now(tz); hh, mm = map(int, at.split(":"))
    slot = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
    if slot <= now + datetime.timedelta(minutes=10): return "shareNow", None
    return "customScheduled", slot.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")

YT_GAP = datetime.timedelta(minutes=int(os.environ.get("YT_GAP_MIN") or 1450))   # unset or empty repo variable -> default; "0" disables
PUBLISHED = os.environ.get("PUBLISHED_JSON", "content/published.json")

YT_NOTIFY = (os.environ.get("YT_SCHEDULING") or "notification").strip().lower() == "notification"
NOTIFY_IN = datetime.timedelta(minutes=3)   # the reminder is a scheduled post, due a moment after the upload

def iso(t): return t.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
def parse(s): return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))

def last_youtube():
    """Latest YouTube attempt (sent, scheduled or failed) recorded in published.json, or None."""
    try: log = json.load(open(PUBLISHED))
    except Exception: return None
    ts = [parse(e["youtube_at"]) for e in log if e.get("youtube_at")]
    return max(ts) if ts else None

POSTS = """query($first: Int, $after: String, $input: PostsInput!) { posts(first: $first, after: $after, input: $input) {
  edges { node { id status dueAt sentAt createdAt } } pageInfo { hasNextPage endCursor } } }"""

def buffer_last_youtube(org, channel_id, max_pages=10):
    """Latest YouTube post Buffer knows for this channel (sent, scheduled or failed; drafts ignored), or None.
    Counts posts made by hand in Buffer too (e.g. a Duplicate on the Tuesday gap day), which published.json never sees.
    Returns None and warns if the query fails, so the caller falls back to published.json."""
    best, after = None, None
    try:
        for _ in range(max_pages):
            r = gql(POSTS, {"first": 50, "after": after, "input": {"organizationId": org, "filter": {"channelIds": [channel_id]}}})["posts"]
            for e in r.get("edges") or []:
                n = e["node"]
                if str(n.get("status") or "").lower() == "draft": continue
                ts = n.get("sentAt") or n.get("dueAt")
                if ts:
                    t = parse(ts); best = t if best is None or t > best else best
            pi = r.get("pageInfo") or {}
            if not pi.get("hasNextPage"): break
            after = pi.get("endCursor")
        return best
    except Exception as e:
        print("::warning::could not read YouTube posts from Buffer, using published.json only:", str(e)[:300]); return None

def youtube_when(mode, due, buffer_last=None):
    """Push the YouTube post past Buffer's rolling 24 h limit if needed. Uses the later of published.json and Buffer."""
    now = datetime.datetime.now(datetime.timezone.utc)
    last = max([x for x in (last_youtube(), buffer_last) if x], default=None)
    print("youtube: last post", last.isoformat() if last else "none")
    t = parse(due) if due else now
    if last and YT_GAP and t < last + YT_GAP: t = last + YT_GAP
    if t <= now + datetime.timedelta(minutes=10): return "shareNow", None, now
    return "customScheduled", iso(t), t

# ---- post status (schema discovered by introspection, so a Buffer schema change degrades to a warning)
_ST = {}
def _named(t):
    while t and t.get("ofType"): t = t["ofType"]
    return t["name"] if t else None
def _fields(name):
    d = gql('query($n: String!) { __type(name: $n) { fields { name type { name kind ofType { name kind ofType { name kind } } } } '
            'inputFields { name type { name kind ofType { name kind ofType { name kind } } } } } }', {"n": name})["__type"] or {}
    return d.get("fields") or [], d.get("inputFields") or []
def status_query():
    if "q" in _ST: return _ST["q"]
    q = None
    try:
        qf, _ = _fields("Query"); post = next(f for f in qf if f["name"] == "post")
        full = gql('{ __type(name: "Query") { fields { name args { name type { name kind ofType { name kind ofType { name } } } } } } }')
        args = next(f for f in full["__type"]["fields"] if f["name"] == "post")["args"]
        rtype = _named(post["type"]); pf, _ = _fields(rtype); names = {f["name"]: f for f in pf}
        sel = ["id"] + [n for n in ("status", "sentAt", "dueAt", "externalLink") if n in names]
        for n in ("error", "errorMessage", "failedReason"):
            if n in names:
                sub = _fields(_named(names[n]["type"]))[0] if names[n]["type"].get("kind") != "SCALAR" and _named(names[n]["type"]) not in ("String",) else []
                sel.append(n + (" { " + " ".join(x["name"] for x in sub if x["name"] in ("message", "code", "details")) + " }" if sub else ""))
        a = args[0]; at = _named(a["type"])
        if a["name"] == "input":
            _, inf = _fields(at); idf = next(f["name"] for f in inf if f["name"] in ("id", "postId"))
            q = (f"query($v: {at}!) {{ post(input: $v) {{ {' '.join(sel)} }} }}", lambda pid, k=idf: {"v": {k: pid}})
        else:
            q = (f"query($v: {at}!) {{ post({a['name']}: $v) {{ {' '.join(sel)} }} }}", lambda pid: {"v": pid})
    except Exception as e: print("::warning::cannot build Buffer post-status query:", e)
    _ST["q"] = q; return q
def post_status(pid):
    q = status_query()
    if not q: return {}
    try: return gql(q[0], q[1](pid))["post"] or {}
    except Exception as e: print("status query failed:", e); return {}
def is_failed(p): return str(p.get("status", "")).lower() in ("error", "failed", "failure") or bool(p.get("error") or p.get("errorMessage") or p.get("failedReason"))
def is_sent(p): return str(p.get("status", "")).lower() in ("sent", "published", "posted") or bool(p.get("sentAt") or p.get("externalLink"))

CREATE = """mutation($input: CreatePostInput!) { createPost(input: $input) {
  ... on PostActionSuccess { post { id } }
  ... on MutationError { message } } }"""

def main():
    if sys.argv[1:] == ["--inspect"]: return inspect()
    d = json.load(open(sys.argv[1])); video = sys.argv[2]
    if not KEY and not DRY: sys.exit("BUFFER_API_KEY not set")
    tags = " ".join("#" + "".join(w[:1].upper() + w[1:] for w in t.split()) for t in d["tags"][:5])
    caption = f"{d['description']}\n\n{tags}".strip()
    title = d["title"][:100]; ai = bool(d.get("ai_disclosure", True))
    mode, due = when()
    meta = {
        "youtube": {"title": title, "type": "short", "privacy": "public", "categoryId": "27", "madeForKids": False,
                    "notifySubscribers": True, "isAiGenerated": ai},
        "instagram": {"type": "reel", "shouldShareToFeed": True, "isAiGenerated": ai},
        "tiktok": {"title": title, "isAiGenerated": ai},
    }
    # firstComment needs a paid Buffer plan: deliberately not sent
    texts = {"youtube": caption, "instagram": caption, "tiktok": f"{title} {tags}"}
    if DRY:
        print("mode:", mode, due); print(json.dumps({"meta": meta, "texts": texts}, indent=1, ensure_ascii=False)); return
    org, chans = org_and_channels()
    only = {p.strip() for p in os.environ.get("ONLY_PLATFORMS", "").split(",") if p.strip()}
    targets = [c for c in chans if c["service"].lower() in SERVICES and c["service"].lower() in d.get("platforms", SERVICES)
               and (not only or c["service"].lower() in only)]
    print("channels:", [(c["service"], c["name"]) for c in targets])
    if len(targets) < 3: print("WARNING: expected 3 channels (youtube, instagram, tiktok)")
    aid = upload(video, org)
    results, failed, due_by = {}, [], {}
    for c in targets:
        svc = c["service"].lower(); m, du = mode, due
        notify = svc == "youtube" and YT_NOTIFY
        if notify:
            if not c.get("hasActiveMemberDevice"):
                print("::warning::youtube: no phone with the Buffer app and notifications on, so Buffer cannot send the reminder")
            if not du: m, du = "customScheduled", iso(datetime.datetime.now(datetime.timezone.utc) + NOTIFY_IN)
            due_by["youtube_at"] = du
            print(f"youtube: Notify Me -> reminder on the phone at {du} (UTC)")
        elif svc == "youtube":
            m, du, t = youtube_when(mode, due, buffer_last_youtube(org, c["id"]) if YT_GAP else None); due_by["youtube_at"] = iso(t)
            if du: print(f"youtube: Buffer Free allows 1 Short per rolling 24 h -> scheduled for {du} (UTC)")
        inp = {"channelId": c["id"], "text": texts[svc], "schedulingType": "notification" if notify else "automatic", "mode": m,
               "assets": [{"video": {"id": aid}}], "metadata": {svc: meta[svc]}}
        if du: inp["dueAt"] = du
        try:
            res = gql(CREATE, {"input": inp})["createPost"]
        except RuntimeError as e:
            res = {"message": str(e)}
        res = dict(res or {}); res["mode"] = m
        if du: res["dueAt"] = du
        if notify: res["notify"] = True
        print(svc, "->", res); results[svc] = res
        if not res.get("post"): failed.append(svc)
    # Buffer accepts a post first and publishes it a little later: wait for the real outcome of immediate posts
    pending = {s_: r["post"]["id"] for s_, r in results.items() if r.get("post") and (r["mode"] == "shareNow" or (r.get("notify") and not due))}
    for _ in range(int(os.environ.get("STATUS_WAIT_POLLS", "24"))):          # up to ~6 min
        if not pending: break
        time.sleep(15)
        for s_, pid in list(pending.items()):
            st = post_status(pid)
            if not st: continue
            results[s_]["status"] = st.get("status"); 
            if is_failed(st):
                results[s_]["error"] = st.get("error") or st.get("errorMessage") or st.get("failedReason") or st.get("status")
                print(f"::error::{s_} post failed in Buffer: {results[s_]['error']}"); failed.append(s_); pending.pop(s_)
            elif is_sent(st): print(f"{s_}: " + ("reminder sent to the phone, finish it in the YouTube app" if results[s_].get("notify") else "sent")); pending.pop(s_)
    for s_ in pending: print(f"::warning::{s_}: Buffer had not confirmed the post yet (status {results[s_].get('status')})")
    json.dump({"id": d["id"], "mode": mode, "dueAt": due, "results": results, **due_by,
               "posted_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}, open("post_result.json", "w"), indent=1)
    later = [s_ for s_, r in results.items() if r.get("post") and r["mode"] != "shareNow" and not (r.get("notify") and not due)]
    if later: print(f"::notice::scheduled, not confirmed yet: {later} (publish/track.py checks them daily)")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as fh: fh.write(f"scheduled={'true' if later or pending else 'false'}\n")
    if failed:
        print("\nFAILED:", failed); sys.exit(1)

if __name__ == "__main__":
    main()
