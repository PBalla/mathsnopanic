#!/usr/bin/env python3
"""Upload a Short straight to YouTube with Google's own API (no Buffer, no reminders, no 24 h wait).

    python3 publish/youtube.py --check                            # which channel the sign-in belongs to
    python3 publish/youtube.py --private-test drafts/<id>.json video.mp4   # upload as PRIVATE, to test

Env: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (GitHub secrets; scopes youtube.upload + youtube.readonly).
Google Cloud project "mathsnopanic-uploader"; its app must stay "In production": in "Testing" the sign-in dies after 7 days.
New sign-in: developers.google.com/oauthplayground with the project's own client, then replace YT_REFRESH_TOKEN.
Quota: 100 uploads a day. Docs: https://developers.google.com/youtube/v3/docs/videos/insert
"""
import json, os, sys, time
import requests

TOKEN, API = "https://oauth2.googleapis.com/token", "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos"
NAMES = ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN")
RETRY = (500, 502, 503, 504)
_TOK = {}

class YouTubeError(RuntimeError): pass

def configured(): return all(os.environ.get(n, "").strip() for n in NAMES)

def token():
    if _TOK.get("until", 0) > time.time(): return _TOK["t"]
    missing = [n for n in NAMES if not os.environ.get(n, "").strip()]
    if missing: raise YouTubeError(f"missing GitHub secrets: {', '.join(missing)}")
    cid, sec, ref = (os.environ[n].strip() for n in NAMES)
    r = requests.post(TOKEN, data={"client_id": cid, "client_secret": sec, "refresh_token": ref, "grant_type": "refresh_token"}, timeout=60)
    js = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
    if r.status_code != 200:
        why = js.get("error", r.status_code)
        hint = {"invalid_grant": "the YouTube sign-in expired or was withdrawn: sign in again and replace the YT_REFRESH_TOKEN secret",
                "invalid_client": "YT_CLIENT_ID or YT_CLIENT_SECRET is wrong",
                "unauthorized_client": "YT_REFRESH_TOKEN was made with a different client than YT_CLIENT_ID"}.get(why, js.get("error_description", ""))
        raise YouTubeError(f"Google sign-in failed ({why}): {hint}")
    _TOK.update(t=js["access_token"], until=time.time() + int(js.get("expires_in", 3600)) - 120)
    return _TOK["t"]

def _fail(what, r):
    try: e = r.json()["error"]; msg = f"{(e.get('errors') or [{}])[0].get('reason', '')}: {e.get('message', '')}"
    except Exception: msg = r.text[:300]
    raise YouTubeError(f"{what} failed ({r.status_code}) {msg}")

def get(path, **params):
    for i in range(4):
        r = requests.get(f"{API}/{path}", params=params, headers={"Authorization": f"Bearer {token()}"}, timeout=60)
        if r.status_code in RETRY and i < 3: time.sleep(2 ** i); continue
        if r.status_code != 200: _fail(path, r)
        return r.json()

def channel():
    items = get("channels", part="snippet,contentDetails", mine="true").get("items") or []
    if not items: raise YouTubeError("this Google account has no YouTube channel: sign in again and pick the right channel")
    c = items[0]; return {"id": c["id"], "title": c["snippet"]["title"], "uploads": c["contentDetails"]["relatedPlaylists"]["uploads"]}

def videos(ids):
    """{id: video} with snippet, status and statistics."""
    out = {}
    for i in range(0, len(ids), 50):
        for v in get("videos", part="snippet,status,statistics", id=",".join(ids[i:i + 50]), maxResults=50).get("items") or []: out[v["id"]] = v
    return out

def recent(pages=1):
    """The channel's newest uploads (50 a page), made by hand or by any tool."""
    ids, tok, pl = [], None, channel()["uploads"]
    for _ in range(pages):
        r = get("playlistItems", part="contentDetails", playlistId=pl, maxResults=50, **({"pageToken": tok} if tok else {}))
        ids += [x["contentDetails"]["videoId"] for x in r.get("items") or []]; tok = r.get("nextPageToken")
        if not tok: break
    return videos(ids)

def upload(path, title, text, tags, privacy="public", publish_at=None, ai=True):
    """Resumable upload; returns the video id. A broken connection carries on from where it stopped, so it never uploads twice."""
    size = os.path.getsize(path)
    status = {"privacyStatus": "private" if publish_at else privacy, "selfDeclaredMadeForKids": False, "containsSyntheticMedia": bool(ai)}
    if publish_at: status["publishAt"] = publish_at
    body = {"snippet": {"title": title[:100], "description": text[:4900], "tags": tags, "categoryId": "27", "defaultLanguage": "en", "defaultAudioLanguage": "en"}, "status": status}
    r = requests.post(UPLOAD, params={"uploadType": "resumable", "part": "snippet,status"}, json=body, timeout=60,
                      headers={"Authorization": f"Bearer {token()}", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)})
    if r.status_code != 200: _fail("upload", r)
    url, sent, data = r.headers["Location"], 0, open(path, "rb").read()
    for i in range(6):
        h = {"Authorization": f"Bearer {token()}", "Content-Type": "video/mp4"}
        if sent: h["Content-Range"] = f"bytes {sent}-{size - 1}/{size}"
        try: r = requests.put(url, data=data[sent:], headers=h, timeout=600)
        except requests.RequestException: r = None
        if r is not None and r.status_code in (200, 201): return r.json()["id"]
        if r is not None and r.status_code not in RETRY + (308,): _fail("upload", r)
        time.sleep(2 ** i)
        try: q = requests.put(url, headers={"Authorization": f"Bearer {token()}", "Content-Range": f"bytes */{size}"}, timeout=60)   # how much arrived?
        except requests.RequestException: continue
        if q.status_code in (200, 201): return q.json()["id"]
        sent = int(q.headers["Range"].split("-")[1]) + 1 if q.status_code == 308 and q.headers.get("Range") else 0
    raise YouTubeError("upload did not finish after 6 tries")

def state(v, want="public"):
    """(status, error) in the words published.json uses: sent | scheduled | sending | error."""
    if not v: return "error", "the video is no longer on YouTube"
    s = v["status"]; up = s.get("uploadStatus")
    if up in ("failed", "rejected", "deleted"): return "error", f"YouTube {up} it: {s.get('failureReason') or s.get('rejectionReason') or 'no reason given'}"
    if s.get("publishAt") and s["privacyStatus"] == "private": return "scheduled", None
    if up != "processed": return "sending", None
    if s["privacyStatus"] != want: return "error", f"it is {s['privacyStatus']} on YouTube, not {want}"
    return "sent", None

def wait(vid, want="public", polls=24, every=15):
    st, err = "sending", None
    for _ in range(polls):
        st, err = state(videos([vid]).get(vid), want)
        if st in ("sent", "scheduled") or (st == "error" and "no longer" not in err): break      # a new video can take a moment to be listed
        time.sleep(every)
    return st, err

def post(d, path, title, text, publish_at=None, privacy="public"):
    """Upload a draft, unless a video with this title is already on the channel. Returns the result for published.json."""
    ch = channel(); print(f"youtube: channel {ch['title']}")
    dup = next((v for v in recent().values() if v["snippet"]["title"].strip() == title.strip()), None)
    if dup:
        st, err = state(dup, privacy); vid = dup["id"]; print(f"youtube: already on the channel, not uploading again ({vid})")
    else:
        vid = upload(path, title, text, d.get("tags", []), privacy, publish_at, d.get("ai_disclosure", True)); print("youtube: uploaded", vid)
        st, err = wait(vid, privacy)
    res = {"video_id": vid, "url": f"https://www.youtube.com/shorts/{vid}", "via": "youtube-api", "mode": "customScheduled" if publish_at else "shareNow", "status": st}
    if publish_at: res["dueAt"] = publish_at
    if err: res["error"] = err
    return res

if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["--check"]: c = channel(); print(f"signed in to YouTube channel: {c['title']} ({c['id']})")
        elif sys.argv[1:2] == ["--private-test"] and len(sys.argv) == 4:
            import post as p
            d = json.load(open(sys.argv[2])); title, text, _ = p.words(d); r = post(d, sys.argv[3], title, text, privacy="private")
            print(json.dumps(r, indent=1)); print(f"::notice::private test: {r['status']} https://studio.youtube.com/video/{r['video_id']}/edit"); sys.exit(r["status"] == "error")
        else: sys.exit(__doc__)
    except YouTubeError as e: sys.exit(f"::error::{e}")
