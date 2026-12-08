#!/usr/bin/env bash
# Open a draft for human approval: pre-release with the video, draft/<id> branch, PR.
#   bash scripts/open_draft.sh <id>          (expects out/<id>/video.mp4 and specs/<id>.json)
# Merge the PR = approve (GitHub Action posts it). Close the PR with a comment = reject.
set -euo pipefail
ID="$1"; OUT="out/$ID"
mkdir -p drafts
[ -f "$OUT/video.mp4" ] && [ -f "specs/$ID.json" ] || { echo "missing $OUT/video.mp4 or specs/$ID.json"; exit 1; }

python3 - "$ID" <<'EOF'
import json, sys
i = sys.argv[1]; spec = json.load(open(f"specs/{i}.json")); meta = json.load(open(f"out/{i}/meta.json"))
m = spec.get("meta", {})
draft = {"id": i, "title": m["title"], "description": m.get("description", ""), "tags": m.get("tags", []),
         "answer": m.get("answer", ""), "first_comment": m.get("first_comment", ""),
         "platforms": ["youtube", "instagram", "tiktok"], "release_tag": f"draft-{i}", "duration": meta["duration"],
         "ai_disclosure": True}
json.dump(draft, open(f"drafts/{i}.json", "w"), indent=1, ensure_ascii=False)
topics = json.load(open("content/topics.json"))
for t in topics:
    if t["id"] == m.get("topic"): t["status"] = "published"   # takes effect only if the PR is merged
json.dump(topics, open("content/topics.json", "w"), indent=1, ensure_ascii=False)
d = draft
body = f"""## 🎬 {d['title']}

**{d['duration']}s** · video: see release **`{d['release_tag']}`** (Assets → video.mp4) · QA frames: contact.jpg

**Description:** {d['description']}
**Tags:** {', '.join(d['tags'])}
**Challenge answer (pin it in the comments after ~24h):** {d['answer']}

---
✅ **Merge** this PR to publish to YouTube Shorts, Instagram Reels and TikTok.
❌ **Close** it with a comment saying what's wrong. The next run learns from it and remakes the topic.
"""
open(f"out/{i}/pr_body.md", "w").write(body)
EOF

TITLE=$(python3 -c "import json;print(json.load(open('drafts/$ID.json'))['title'])")
git checkout -B "draft/$ID"
git add "specs/$ID.json" "drafts/$ID.json" content/topics.json content/lessons.md
git commit -m "Draft: $TITLE" -q
git push -u origin "draft/$ID" -q --force
gh release delete "draft-$ID" -y --cleanup-tag 2>/dev/null || true
gh release create "draft-$ID" "$OUT/video.mp4" "$OUT/contact.jpg" --prerelease --target "draft/$ID" \
   --title "Draft: $TITLE" --notes "Pending approval. Merge the PR to publish."
URL=$(gh pr create --base main --head "draft/$ID" --title "🎬 $TITLE" --body-file "$OUT/pr_body.md" 2>/dev/null \
      || gh pr view "draft/$ID" --json url -q .url)
echo "PR: $URL"
git checkout -q main
