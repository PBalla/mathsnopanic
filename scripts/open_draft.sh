#!/usr/bin/env bash
# Open a draft for human approval (REST-only; works from Claude cloud sessions).
#   bash scripts/open_draft.sh <id>      expects out/<id>/video.mp4, out/<id>/contact.jpg, specs/<id>.json
# - video + QA frames go on a throwaway orphan branch media/<id> (never merged; deleted after posting)
# - spec + draft metadata + any new picture elements go on branch draft/<id>, and a PR is opened against main
# Merge the PR = approve (the GitHub Action posts it). Close the PR with a comment = reject.
set -euo pipefail
ID="$1"; OUT="out/$ID"; REPO="${REPO:-$(git remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')}"
mkdir -p drafts
[ -f "$OUT/video.mp4" ] && [ -f "specs/$ID.json" ] || { echo "missing $OUT/video.mp4 or specs/$ID.json"; exit 1; }

# 1) media branch (orphan commit built with plumbing, so the working tree is untouched)
BV=$(git hash-object -w "$OUT/video.mp4"); BC=$(git hash-object -w "$OUT/contact.jpg")
TREE=$(printf "100644 blob %s\tvideo.mp4\n100644 blob %s\tcontact.jpg\n" "$BV" "$BC" | git mktree)
MC=$(git -c user.name="shorts-agent" -c user.email="shorts-agent@users.noreply.github.com" commit-tree "$TREE" -m "media for $ID")
git -c push.negotiate=true push -q -f origin "$MC:refs/heads/media/$ID"

# 2) draft metadata + PR body
python3 - "$ID" "$REPO" <<'EOF'
import json, sys
i, repo = sys.argv[1], sys.argv[2]
spec = json.load(open(f"specs/{i}.json")); meta = json.load(open(f"out/{i}/meta.json")); m = spec.get("meta", {})
draft = {"id": i, "title": m["title"], "description": m.get("description", ""), "tags": m.get("tags", []),
         "answer": m.get("answer", ""), "first_comment": m.get("first_comment", ""),
         "platforms": ["youtube", "instagram", "tiktok"], "media_branch": f"media/{i}", "duration": meta["duration"],
         "ai_disclosure": True, "format": m.get("format", ""), "hook": m.get("hook", ""), "challenge_type": m.get("challenge_type", "")}
json.dump(draft, open(f"drafts/{i}.json", "w"), indent=1, ensure_ascii=False)
topics = json.load(open("content/topics.json"))
for t in topics:
    if t["id"] == m.get("topic"): t["status"] = "published"      # only lands on main if the PR is merged
json.dump(topics, open("content/topics.json", "w"), indent=1, ensure_ascii=False)
raw = f"https://github.com/{repo}/raw/media/{i}"
body = f"""## 🎬 {draft['title']}

▶️ **[Watch video]({raw}/video.mp4)** ({draft['duration']}s) · 🖼 [QA frames]({raw}/contact.jpg)

**Format:** `{draft['format'] or 'n/a'}` (hook: {draft['hook'] or 'n/a'}, challenge: {draft['challenge_type'] or 'n/a'})
**Description:** {draft['description']}
**Tags:** {', '.join(draft['tags'])}
**Challenge answer (pin as a comment ~24h after posting):** {draft['answer']}

---
✅ **Merge** to publish to YouTube Shorts, Instagram Reels and TikTok (posts immediately on merge).
❌ **Close with a comment** saying what's wrong: the next run learns from it and remakes the topic.
"""
json.dump({"title": f"🎬 {draft['title']}", "head": f"draft/{i}", "base": "main", "body": body}, open(f"out/{i}/pr.json", "w"))
EOF

# 3) draft branch + PR
git checkout -q -B "draft/$ID"
git add "specs/$ID.json" "drafts/$ID.json" content/topics.json content/lessons.md
git add AGENT.md engine qa remotion specs/examples   # new picture elements ship in the same PR (out/, node_modules/ etc. are ignored)
git -c user.name="shorts-agent" -c user.email="shorts-agent@users.noreply.github.com" commit -q -m "Draft: $ID"
git -c push.negotiate=true push -q -f -u origin "draft/$ID"
URL=$(gh api "repos/$REPO/pulls" --input "$OUT/pr.json" -H "Content-Type: application/json" --jq .html_url 2>/dev/null \
      || gh api "repos/$REPO/pulls?head=${REPO%%/*}:draft/$ID&state=open" --jq '.[0].html_url')
echo "PR: $URL"
git checkout -q main
