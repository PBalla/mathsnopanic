#!/usr/bin/env python3
"""Post an approved Short to YouTube Shorts, Instagram Reels and TikTok via Upload-Post.

    python3 publish/post.py drafts/<id>.json video.mp4

Env: UPLOAD_POST_API_KEY, UPLOAD_POST_USER (the Upload-Post profile name),
     POST_AT_LOCAL (optional "HH:MM" Europe/Dublin; if that time is still ahead today, the post is
     scheduled for then, otherwise it goes out now), DRY_RUN=1 to print the request without sending.
Docs: https://docs.upload-post.com/api/upload-video
"""
import json, os, sys, time, datetime
from zoneinfo import ZoneInfo
import requests

API = "https://api.upload-post.com/api"
d = json.load(open(sys.argv[1])); video = sys.argv[2]
key, user = os.environ.get("UPLOAD_POST_API_KEY"), os.environ.get("UPLOAD_POST_USER")
if not (key and user) and not os.environ.get("DRY_RUN"): sys.exit("UPLOAD_POST_API_KEY / UPLOAD_POST_USER not set")

hashtags = " ".join("#" + "".join(w[:1].upper() + w[1:] for w in t.split()) for t in d["tags"][:5])
caption = f"{d['description']}\n\n{hashtags}".strip()
title = d["title"][:100]

fields = [
    ("user", user or "dry-run"), ("title", title), ("async_upload", "true"),
    # YouTube
    ("youtube_description", caption), ("privacyStatus", "public"),
    ("selfDeclaredMadeForKids", "false"), ("categoryId", "27"),           # 27 = Education
    ("containsSyntheticMedia", "true" if d.get("ai_disclosure", True) else "false"),
    # Instagram
    ("instagram_description", caption), ("media_type", "REELS"), ("share_to_feed", "true"),
    # TikTok
    ("tiktok_title", f"{title} {hashtags}"[:2200]), ("privacy_level", "PUBLIC_TO_EVERYONE"),
    ("is_aigc", "true" if d.get("ai_disclosure", True) else "false"),
]
for p in d.get("platforms", ["youtube", "instagram", "tiktok"]): fields.append(("platform[]", p))
for t in d["tags"]: fields.append(("tags[]", t))
if d.get("first_comment"): fields.append(("first_comment", d["first_comment"]))

at = os.environ.get("POST_AT_LOCAL", "").strip()
if at:
    tz = ZoneInfo("Europe/Dublin"); now = datetime.datetime.now(tz); hh, mm = map(int, at.split(":"))
    slot = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
    if slot > now + datetime.timedelta(minutes=10):
        fields.append(("scheduled_date", slot.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")))

if os.environ.get("DRY_RUN"):
    for k, v in fields: print(f"{k} = {v}")
    sys.exit(0)

with open(video, "rb") as fh:
    r = requests.post(f"{API}/upload", headers={"Authorization": f"Apikey {key}"}, data=fields,
                      files={"video": (os.path.basename(video), fh, "video/mp4")}, timeout=600)
print("upload:", r.status_code, r.text[:2000])
r.raise_for_status()
res = r.json(); rid = res.get("request_id")
result = {"id": d["id"], "response": res, "posted_at": datetime.datetime.utcnow().isoformat() + "Z"}
if rid:                                       # poll the async job for up to ~10 minutes
    for _ in range(40):
        time.sleep(15)
        s = requests.get(f"{API}/uploadposts/status", params={"request_id": rid},
                         headers={"Authorization": f"Apikey {key}"}, timeout=60)
        print("status:", s.status_code, s.text[:1000])
        try: js = s.json()
        except ValueError: continue
        result["status"] = js
        txt = json.dumps(js).lower()
        if any(w in txt for w in ('"completed"', '"success"', '"failed"', '"error"', '"scheduled"')): break
json.dump(result, open("post_result.json", "w"), indent=1)
txt = json.dumps(result.get("status", res)).lower()
if '"failed"' in txt or '"error"' in txt: sys.exit("one or more platforms failed: see post_result.json")
