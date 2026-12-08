# Shorts Studio

Daily maths Shorts for UK & Irish teens: made by an AI agent, approved by a human, posted automatically.
Nothing runs on a personal laptop.

```
 07:40 daily ─► Claude scheduled task (cloud)
                 reads AGENT.md → picks topic → writes spec → engine renders video
                 → GitHub pre-release (video) + PR "🎬 <title>"  → notifies you with the video + PR link
 you ─────────► watch it → MERGE the PR (approve)  or  CLOSE with a comment (reject + feedback)
 on merge ────► GitHub Action (cloud) → Upload-Post API → YouTube Shorts + Instagram Reels + TikTok
                 → logs to content/published.json
```

| Path | What |
|---|---|
| `AGENT.md` | The whole brief for any AI model: format rules, daily procedure, spec reference, QA |
| `engine/make_video.py` | Spec JSON → voice (Kokoro, free), captions, animated visuals, SFX, `video.mp4` + `contact.jpg` |
| `engine/setup.sh` | Installs deps and the voice model (verified by SHA-256) |
| `specs/examples/` | Worked specs (two-coins, ten-percent) |
| `content/topics.json` | Topic backlog (30 to start; the agent tops it up) |
| `content/lessons.md` | Your feedback, turned into rules the agent must follow |
| `scripts/open_draft.sh` | Opens the approval PR |
| `publish/post.py` | Posts via Upload-Post (dry run: `DRY_RUN=1`) |
| `.github/workflows/publish.yml` | Runs on PR merge |

## One-time setup (you)

1. **Social accounts** (adult-owned): a YouTube channel, an Instagram **professional** (Creator) account, a TikTok account.
   Same channel name on all three.
2. **Upload-Post** (upload-post.com): sign up, choose a plan that includes TikTok (Basic or higher),
   create one profile (e.g. `mathsshorts`) and connect all three accounts to it. Copy the API key.
3. **GitHub**: create an empty **private** repo `shorts-studio`. In *Settings → Secrets and variables → Actions*, add:
   - secret `UPLOAD_POST_API_KEY` = your key
   - secret `UPLOAD_POST_USER` = the profile name from step 2
   - variable `POST_AT_LOCAL` = `17:00` (optional: approved videos then go out at 5 pm Irish time, after school)
4. **Connect GitHub to Claude** in claude.ai settings, so the cloud agent can push drafts.
5. Push this code to the repo (or ask Claude to), then ask Claude to create the daily scheduled task.

## Daily (you, ~2 minutes)
Open the notification, watch the video, then on GitHub (mobile app is fine) **Merge** to publish or **Close + comment** to reject.
Pin the challenge answer (it's in the PR) as a comment the next day.

## Run by hand
```bash
bash engine/setup.sh
python3 engine/make_video.py specs/examples/ten-percent.json out/test          # full render
python3 engine/make_video.py specs/examples/ten-percent.json out/test --stills # QA frames only
```
