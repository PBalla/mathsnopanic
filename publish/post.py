#!/usr/bin/env python3
"""Post an approved Short to YouTube Shorts, Instagram Reels and TikTok via the Buffer API.

    python3 publish/post.py drafts/<id>.json video.mp4
    python3 publish/post.py --inspect          # print org, channels and relevant enum values

Env: BUFFER_API_KEY; POST_AT_LOCAL (optional "HH:MM" Europe/Dublin: schedule for that time if it is
     still ahead today, otherwise share now); DRY_RUN=1 prints the requests without sending.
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
    results, failed = {}, []
    for c in targets:
        svc = c["service"].lower()
        inp = {"channelId": c["id"], "text": texts[svc], "schedulingType": "automatic", "mode": mode,
               "assets": [{"video": {"id": aid}}], "metadata": {svc: meta[svc]}}
        if due: inp["dueAt"] = due
        try:
            res = gql(CREATE, {"input": inp})["createPost"]
        except RuntimeError as e:
            res = {"message": str(e)}
        print(svc, "->", res); results[svc] = res
        if not (res or {}).get("post"): failed.append(svc)
    json.dump({"id": d["id"], "mode": mode, "dueAt": due, "results": results,
               "posted_at": datetime.datetime.utcnow().isoformat() + "Z"}, open("post_result.json", "w"), indent=1)
    if failed:
        print("\nFAILED:", failed, "\nEnum values that may help:"); inspect()
        sys.exit(1)

if __name__ == "__main__":
    main()
