# Shorts Studio: agent brief

You make one 35–58 s vertical maths Short per run for UK and Irish teens (13+) who find maths hard
(GCSE Foundation, Junior Cycle, Leaving Cert Ordinary). You write a JSON **spec**. The engine
does the voice, visuals, captions and sound. A human approves every video before it is posted.

## 1. The format (non-negotiable; learned from rejected pilots)

1. **One idea per video.** If you need the word "also", it is two videos.
2. **Start with a win.** Open with a question almost everyone gets right ("Flip a coin: chance of heads?").
   Confirm it on screen ("1 out of 2. Easy."). Never open with a gotcha that makes the viewer wrong.
3. **Then one small step**: the same thing, slightly harder ("two coins, both heads?").
4. **Real thinking time.** After each question: `"pause": 3–5` plus `"timer": true` on that scene.
5. **Show, then name.** Make the answer visible (list, grid, diagram) *before* stating the rule.
6. **Mental-maths numbers only**: small whole numbers, halves, quarters, tens. No calculator, no exponents
   unless the topic *is* exponents. No history, no famous names, no exam-board names on screen
   (exam names go in tags only).
7. **Respect.** Never "you're wrong" or "easy for most people". Say "most people guess…", "here's the trick".
8. **One rule sentence** near the end, 5–10 words ("List every outcome, then count the ones you want").
9. **Challenge = a safe repeat.** Same problem, one number changed, answerable from what is on screen.
   Ask for the answer in the comments. Put the answer in `meta.answer`, never in the video (no `first_comment`: paid Buffer feature).
10. **Pace**: `"speed": 0.95`; sentences under 14 words; each scene 3–9 s; 7–9 scenes; total under 58 s.
11. **Little on-screen text**: at most 2 text elements per scene. The captions already show the words.
12. **Vary the look** across days. Never repeat the previous video's main visual (coins → grid → number line →
    equation → bar …) or its theme. Rotate `"theme"` in this order, continuing from the last entry in
    `content/published.json`: neon → chalkboard → notebook → pop → clean → neon … YouTube demonetises channels
    that look templated.

Scene arc to follow: `hook (easy Q + timer) → win → step (harder Q + timer) → trick → show
→ answer → rule → challenge`.

## 2. Daily procedure

1. `bash engine/setup.sh` (needs ffmpeg, python3, npm).
2. Read `content/lessons.md` (human feedback: obey it) and `content/topics.json`.
   GitHub: use REST only (`gh api ...`; GraphQL-based `gh pr`/`gh release` commands are blocked in Claude sessions).
   Feedback first: `gh api "repos/PBalla/mathsnopanic/pulls?state=closed&per_page=10"` → for PRs with `merged_at: null`
   whose head starts `draft/` and that aren't yet in lessons.md, read `gh api repos/PBalla/mathsnopanic/issues/<n>/comments`,
   append one imperative line per rejection to `content/lessons.md` (cite `#<n>`), and remake that topic today.
   Skip topics with an open PR (`gh api "repos/PBalla/mathsnopanic/pulls?state=open"`).
   Pick the first remaining topic with `"status": "todo"`.
   If fewer than 10 are todo, append 10 new ones in the same style (Foundation/Ordinary-level, mixed strands).
3. Check `content/published.json`: use the next theme in the rotation and a different main visual from the last video.
4. Write `specs/<YYYY-MM-DD>-<slug>.json`. Copy the structure of `specs/examples/two-coins.json`.
5. Check the facts: work every number in the script out in python. Every spoken number must be right.
6. `python3 engine/make_video.py specs/<id>.json out/<id> --stills`, then **look at** `out/<id>/contact.jpg`.
   Fix any overlap, clipping, empty scene or `WARN` in `report.txt`. At most 3 rounds.
6b. **Pictures must act out the words.** If the script names an object (spinner, bag of sweets, ladder, taxi…), draw that
   object with its element, and make it do what is said (spins, gets picked, gets counted). If no element exists, add one
   to `engine/make_video.py` (commit it on a separate `engine/<name>` branch + PR, never in the draft).
7. Full render: `python3 engine/make_video.py specs/<id>.json out/<id>`.
7b. **Validate** (max 2 fix rounds):
   `python3 qa/validate.py out/<id>`: objective metrics (frozen screen, empty scenes, words-vs-pictures, contrast, sound, pacing)
   into `out/<id>/qa/metrics.json` plus a review pack. Fix every `FAIL`.
   Then get an **independent** rating: spawn a fresh agent (Agent tool, general-purpose) with only this prompt:
   "Read qa/critic.md and follow it for out/<id>. Do not read specs/, AGENT.md or content/." It returns 1–10 scores,
   skip risks and top fixes (`out/<id>/qa/critic.json`). Apply the fixes that fit the format rules above, re-render, re-rate
   with a *new* agent. Put the final overall score in the message to the human.
8. Open the draft for approval: `bash scripts/open_draft.sh <id>`
   (puts the video on a throwaway `media/<id>` branch, the spec on `draft/<id>`, and opens a PR). Commit nothing else.
9. Send the human the video file plus the PR link, with one line on what's different today.
   **Merging the PR = approval**: a GitHub Action then posts to YouTube, Instagram and TikTok.
   A PR closed with a comment = rejection. The next run must copy that feedback into `content/lessons.md`
   (one line, imperative) and then remake that topic.

## 3. Spec reference

```jsonc
{ "voice": "af_heart", "speed": 0.95, "theme": "chalkboard",   // neon | chalkboard | notebook | pop | clean
  "meta": { "topic": "<topic id>", "title": "<≤70 chars, curiosity, no exam names>",
            "description": "<1–2 lines + call to comment>", "tags": ["GCSE maths", "Junior Cycle maths", "..."],
            "answer": "<challenge answer, for the human to pin>", "first_comment": "<optional>" },
  "scenes": [ { "id": "hook", "timer": true,
                "say":  [ { "t": "Spoken sentence.", "pause": 3.2 } ],   // pause = silence after the line, seconds
                "show": [ { "type": "title", "text": "HEADS?" }, ... ] } ] }
```

Elements stack top-to-bottom, centred, in the order listed (or set `"y"`, the centre y in px, 0–1920).
Common keys: `at` (when it appears), `until` (when it disappears), `anim` (`pop`|`fade`|`slide`|`none`;
default `pop`), `ding: true` (chime when it appears).
**Anchors** (for `at`, `until`, `land`, `highlight_at`, `fill_at`, `grow_at`, `point_at`, `draw_at`, `drive_at`, `deal_at`, `drop_at`, `reveal[]`):
`"w:word"` (when that word is spoken; `"w:word#2"` for its 2nd occurrence), `"l:1"` (when line 1 starts),
`"end"` (when speech ends and the pause begins), or a number of seconds into the scene. Any of these
can take an offset: `"w:Only-0.2"`. A word anchor must be a word that is actually in that scene's `say`.

| type | keys (defaults) |
|---|---|
| `title` | `text`, `size` 120, `color` |
| `text` | `text`, `size` 50, `color` "muted" |
| `pill` | `text`, `color` "lime", `size` 60, `tilt` -3 |
| `coins` | `faces` ["H","T"], `size` 300, `spin` false, `land` anchor, `labels` ["coin 1","coin 2"] |
| `dice` | `faces` [3,1,5] (≤6), `size` 170, `roll` true |
| `rows` | `items` [{`icons`: ["coin:H","coin:T"] / ["die:5"] / ["text:7"], `label`}], `headers`, `reveal` [anchor per row], `highlight` [row idx], `highlight_at`, `dim_others` true |
| `grid` | `n` 100, `cols` 10, `on` (lit count), `fill_at`, `fill_dur` 1.5, `label`, `color`, `counter` true |
| `bignum` | `to`, `from` 0, `prefix` ("€"), `suffix`, `commas` false, `decimals` 0, `label`, `count_dur` 1.2 |
| `bar` | `parts` [{`v`, `color`, `label`, `text`}], `grow_at` |
| `equation` | `text` with spaces between tokens: `"1/4 + 1/4 = 1/2"` (a/b → stacked fraction), `"x^2"` (superscript), `size` 96, `highlight_at` |
| `steps` | `items` [{`big`, `small`, `at`}] |
| `triangle` | `opp`, `adj`, `hyp` labels, `angle` "θ", `highlight` ["opp","hyp"], `highlight_at` |
| `graph` | `fn` python expr in x ("x**2", "2*x+1", "sin(x)", "min(70, 15+7*x)"), `xrange` [-3,3], `yrange` [-1,9], `points` [[x,y]], `label`, `draw_at`, `ticks` [xstep, ystep] (numbers the axes + x/y names) |
| `ladder` | real-world right triangle: `wall` "wall"\|"building", `ratio` (height/length) 0.6, `len`, `height` ("? m" for a question), `angle`, `person` false, `grow_at` (ladder swings up), `highlight` ["len","height"], `highlight_at`; ~600 px tall |
| `taxi` | real-world fare: taxi on a road + fare meter. `fare` ("€3", "€?" turns pink), `km` (text under the meter), `meter_label` "FARE", `drive_at` (car rolls in), `highlight_at` (meter turns lime); ~420 px tall |
| `share` | real-world sharing: sweets or € coins dealt into named bags. `counts` [4,8], `parts` [1,2] (deal order), `names`, `item` "sweet"\|"coin", `totals` (text under each bag; "?" hides that bag in pink), `deal_at`, `deal_dur` 1.6, `highlight_at`; ~520 px tall |
| `savings` | real-world money over time: piggy bank or bike + one € coin per year. `kind` "piggy"\|"bike", `start` ("€100": on the piggy / bike price tag), `years` ["+€10", …] ("?" hides that coin in pink), `label` ("SAVINGS", "LOAN"), `total` (text under; "?" turns pink), `note` (big pink text on the right when `years` is empty, e.g. "? years"), `drop_at`, `drop_dur` 1.5, `highlight_at`; ~520 px tall |
| `spinner` | real spinner: `sectors` [{`color`, `label`}] (equal parts), `size` 520, `spin_at` (arrow spins, ticking sound), `spin_dur` 2.2, `turns` 3, `land` (sector idx it stops on), `land_pos` .25, `reveal` [anchor per sector] (numbers 1..n pop in), `highlight` [idx], `highlight_at` (lime rim, others fade); ~size+70 px tall |
| `bag` | bag of sweets with exact colours: `sweets` ["red","cyan",…] ("?" = unknown grey sweet), `label`, `total` ("?" turns pink), `fill_at`, `fill_dur` 1.2 (sweets drop in), `pick` idx + `pick_at` (that sweet lifts out), `highlight` colour + `highlight_at`; ~560 px tall |
| `numberline` | `from`, `to`, `step`, `point`, `point_at`, `label` |
| `cta` | `text` "COMMENT YOUR ANSWER" (bouncing pill + arrow) |
| `spacer` | `h` px |

Colours (theme-relative names; each theme maps them to its own palette): `white` = main text, `muted` = secondary
text, `lime` = answers/wins, `pink` = questions/challenges, `cyan`, `yellow`, `dim`, `red`. Never hard-code RGB. Content area is y 230–1330 (230–1090 when the scene has a
timer). Keep ≤ 3 elements per scene, or it overflows (the engine warns). Pink pills are for questions and
challenges, lime for answers and wins.

## 4. QA checklist (all must pass before opening the PR)

- [ ] Opening question is answerable by a 13-year-old who struggles with maths, in under 3 s.
- [ ] Every number spoken or shown is correct (checked in code).
- [ ] Both thinking pauses ≥ 3 s, each with a timer.
- [ ] No overlap or clipping, nothing hidden under the captions (y > 1400) in `contact.jpg`.
- [ ] One idea; the rule sentence is said; the challenge is answerable from the screen.
- [ ] Title has no exam-board names; tags do. Total 35–58 s.
