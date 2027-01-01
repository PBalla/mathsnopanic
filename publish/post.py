#!/usr/bin/env python3
"""Post an approved Short: Instagram Reels and TikTok via the Buffer API, YouTube Shorts via YouTube's own API.

    python3 publish/post.py drafts/<id>.json video.mp4
    python3 publish/post.py --inspect          # print org, channels and relevant enum values

Env: BUFFER_API_KEY; POST_AT_LOCAL (optional "HH:MM" Europe/Dublin: schedule for that time if it is
     still ahead today, otherwise share now); DRY_RUN=1 prints the requests without sending.
YouTube does not go through Buffer (its Free plan stopped automatic YouTube posts in December 2026): publish/youtube.py
     uploads straight to the channel with Google's API. Needs YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN.
After posting, each immediate post's final status is polled; a platform that fails makes the run fail.
Docs: https://developers.buffer.com (GraphQL at https://api.buffer.com, uploads at https://uploads.buffer.com)
"""
import base64, datetime, json, os, sys, time
from zoneinfo import ZoneInfo
import requests
import youtube as yt

API, UPLOADS = "https://api.buffer.com", "https://uploads.buffer.com"
KEY = os.environ.get("BUFFER_API_KEY", "")
DRY = bool(os.environ.get("DRY_RUN"))
H = {"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
SERVICES = {"instagram", "tiktok"}        # through Buffer; YouTube goes direct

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
    chans = gql("query($o: OrganizationId!) { channels(input: {organizationId: $o}) { id name service isQueuePaused } }", {"o": org})["channels"]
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
    for t in ("ShareMode", "SchedulingType", "PostType", "AssetStatus"):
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

def parse(s): return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))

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

def words(d):
    """(title, caption, hashtags) of a draft."""
    tags = " ".join("#" + "".join(w[:1].upper() + w[1:] for w in t.split()) for t in d["tags"][:5])
    return d["title"][:100], f"{d['description']}\n\n{tags}".strip(), tags

def main():
    if sys.argv[1:] == ["--inspect"]: return inspect()
    d = json.load(open(sys.argv[1])); video = sys.argv[2]
    if not KEY and not DRY: sys.exit("BUFFER_API_KEY not set")
    (title, caption, tags), ai = words(d), bool(d.get("ai_disclosure", True))
    mode, due = when()
    meta = {
        "instagram": {"type": "reel", "shouldShareToFeed": True, "isAiGenerated": ai},
        "tiktok": {"title": title, "isAiGenerated": ai},
    }
    # firstComment needs a paid Buffer plan: deliberately not sent
    texts = {"instagram": caption, "tiktok": f"{title} {tags}"}
    if DRY:
        print("mode:", mode, due); print(json.dumps({"youtube": {"title": title, "text": caption}, "meta": meta, "texts": texts}, indent=1, ensure_ascii=False)); return
    only = {p.strip() for p in os.environ.get("ONLY_PLATFORMS", "").split(",") if p.strip()}
    wanted = {p for p in d.get("platforms", ["youtube", *SERVICES]) if not only or p in only}
    results, failed, targets, aid = {}, [], [], None
    if wanted & SERVICES:
        org, chans = org_and_channels()
        targets = [c for c in chans if c["service"].lower() in wanted & SERVICES]
        print("Buffer channels:", [(c["service"], c["name"]) for c in targets])
        for s_ in sorted((wanted & SERVICES) - {c["service"].lower() for c in targets}):
            results[s_] = {"message": "not connected in Buffer"}; failed.append(s_)
        if targets: aid = upload(video, org)
    for c in targets:
        svc = c["service"].lower(); m, du = mode, due
        inp = {"channelId": c["id"], "text": texts[svc], "schedulingType": "automatic", "mode": m,
               "assets": [{"video": {"id": aid}}], "metadata": {svc: meta[svc]}}
        if du: inp["dueAt"] = du
        try:
            res = gql(CREATE, {"input": inp})["createPost"]
        except RuntimeError as e:
            res = {"message": str(e)}
        res = dict(res or {}); res["mode"] = m
        if du: res["dueAt"] = du
        print(svc, "->", res); results[svc] = res
        if not res.get("post"): failed.append(svc)
    if "youtube" in wanted:
        try: results["youtube"] = yt.post(d, video, title, caption, publish_at=due)
        except Exception as e: results["youtube"] = {"message": f"{type(e).__name__}: {e}", "via": "youtube-api", "status": "error"}
        r = results["youtube"]; print("youtube ->", r)
        if r["status"] == "error": print(f"::error::YouTube: {r.get('error') or r.get('message')}"); failed.append("youtube")
        elif r["status"] == "sending": print("::warning::YouTube is still processing the video (publish/track.py checks it daily)")
    # Buffer accepts a post first and publishes it a little later: wait for the real outcome of immediate posts
    pending = {s_: r["post"]["id"] for s_, r in results.items() if r.get("post") and r["mode"] == "shareNow"}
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
            elif is_sent(st): print(f"{s_}: sent"); pending.pop(s_)
    for s_ in pending: print(f"::warning::{s_}: Buffer had not confirmed the post yet (status {results[s_].get('status')})")
    json.dump({"id": d["id"], "mode": mode, "dueAt": due, "results": results,
               "posted_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}, open("post_result.json", "w"), indent=1)
    later = [s_ for s_, r in results.items() if (r.get("post") and r["mode"] != "shareNow") or r.get("status") == "scheduled" or (s_ == "youtube" and r.get("status") == "sending")]
    if later: print(f"::notice::scheduled, not confirmed yet: {later} (publish/track.py checks them daily)")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as fh: fh.write(f"scheduled={'true' if later or pending else 'false'}\n")
    if failed:
        print("\nFAILED:", failed); sys.exit(1)

if __name__ == "__main__":
    main()
