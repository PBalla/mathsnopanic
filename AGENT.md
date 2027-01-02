# Shorts Studio: agent brief

You make one vertical maths Short per run (about 50–75 s; 60 s+ is wanted) for UK and Irish teens (13+) who find maths hard
(GCSE Foundation, Junior Cycle, Leaving Cert Ordinary). You write a JSON **spec**. The engine makes the voice
(Python, Kokoro) and the **Remotion renderer** (`remotion/`) draws the video in the house style: soft-3D objects, motion
blur, springy motion, camera push-ins, a mix of scene transitions. A human approves every video before it is posted.

## 1. Rules for every video

1. **One idea per video.** If you need the word "also", it is two videos. One main object carries the whole explanation, plus one everyday example: at most 3 picture types before the challenges, 10 scenes, 150 spoken words. When something is unclear, remove things; don't add labels or pictures.
2. **Every video follows this flow, whatever the format:** simple example that introduces the concept (at the level of a 13–16 year old, never a giveaway) → a harder one, worked through step by step on screen → the name and the rule → where it is used in real life, as its own practical scene(s) that show *why* it is useful → the two challenges.
   **A win inside 15 s, and never make the viewer feel wrong.** Every format below gets the viewer a correct answer early.
   A hard question may open the video only with reassurance ("Looks hard? Don't worry, let's decode it.").
3. **Thinking time** after every question: `"pause": 3–5` and either `"timer": true` or a `choice` element (pick-one format). Exception: the two end challenges are answered in the
   comments, so they get no timer and no long pause; go straight on, and into "Comment both answers" (≤ 0.3 s gap).
4. **Show, then name.** Make the answer visible (picture, list, diagram) *before* stating the rule. Then name the concept
   ("This is called probability.") with a pill, show its notation and read it out with what it means.
5. **Pictures act out the words.** When the script names an object (spinner, jar of sweets, ladder, taxi, phone…),
   draw *that* object with its element or an `icon`, and make it do what is said (spins, gets picked, gets counted).
   No generic bar, box or list standing in for a named object. If nothing fits, add an element to `remotion/src/elements.tsx`
   and keep it in the same draft PR as the video (one PR per run, never a separate engine PR).
6. **Examples come in naturally.** Never say or show "Real life" / "In real life" as a label. Lead in with the situation itself:
   "Got a jar of sweets?", "Your weather app says…", "You're sharing a pizza…".
7. **Mental-maths numbers only**: small whole numbers, halves, quarters, tens. No history, famous names or exam-board
   names on screen (exam names go in tags only).
8. **Respect.** Never "you're wrong" or "easy for most people". Say "most people guess…", "here's the trick".
9. **One rule sentence**, 5–10 words, said and shown.
10. **Two challenges at the end, and they must be different kinds of question**, never the lesson again with new numbers.
    - *Easy one*: the same idea, no long working ("Which pays more: €10 a year, or 10% a year?").
    - *Harder one* ("Or try a harder one"): a new situation that needs one extra thought: spot the mistake, compare two deals,
      work backwards, a percent down then up, a tempting wrong answer. Real-world and drawn.
    - At least one of the two shows its answers as `choice` cards (A/B or A/B/C; the wrong options are the common mistakes).
      No `reveal_at`, no `think_at`. When both have options, end with "Comment both letters!".
    Ask for answers in the comments; both answers go in `meta.answer`, never in the video.
    Rotate `meta.challenge_type`: harder-start → missing-number → real-world → bigger-jump.
11. **Sound**: the renderer adds one effect per picture moment and none while the voice counts or lists; don't add `ding: true` to more than one element per scene.
12. **Voice and pace**: every line has a mood (section 4); use at least 3 moods per video. Open with a hook that has feeling and a natural pause ("Wait. Why does…?"), never a flat statement. `"speed": 0.95` (the engine slows every line to about 165 words a minute); at least 0.7 s of silence after every teaching scene and 0.4 s between lines; if a scene or the 15 s win runs late, cut words, never pauses; sentences under 14 words; scenes 3–9 s; at most 3 elements and 2 text elements per scene.
13. **Variety**: never reuse the previous video's main picture type. Always soft-3D objects, but **change the background theme every video**: use the theme after the previous spec's `theme`, in this order, wrapping round: `chalkboard` → `notebook` → `neon` → `pop` → `clean` → `paper`.
14. **Transitions**: each theme mixes four styles by itself (list in `remotion/src/themes.json`), so not every cut is a swipe. Only set `"transition"` on a scene when a style fits the words; never the same style twice in a row, swipes for at most a third of the cuts.

## 2. Story formats (rotate daily; this is what we A/B test)

Use the next format after the `meta.format` of the latest spec in `specs/` (order below, wrapping round). Set
`meta.format` and `meta.hook` exactly as named here: they are recorded in `content/published.json` so views and engagement
can be compared per format later. Each arc is a scene list; adapt scene count to the topic, keep the order.

| `meta.format` | `meta.hook` | Arc |
|---|---|---|
| `easy-first` | `easy-question` | simple example + timer → answer, shown → harder one + timer → worked through step by step → name + notation + rule → where it is used and why (own scene) → challenge → harder challenge |
| `hard-first` | `hard-question` | the harder question big on screen ("Looks hard? Don't worry, let's decode it.", no timer yet) → simple example that introduces the concept → "Now back to the hard one" + timer → worked through step by step → name + notation + rule → where it is used and why (own scene) → challenge → harder challenge |
| `real-world-first` | `scenario` | a real situation drawn with `icon`s / real-world elements, left open ("Your weather app says 25% rain. What does that mean?") → simple example that introduces the concept + timer → harder one + timer, worked through → name + notation + rule → back to the situation, now explained: where it is used and why (own scene) → challenge → harder challenge |
| `pick-one` | `choice` | simple example as a `choice` (two options, 3–4 s pause, then reveal on the spoken answer) instead of a timer → harder one, also a `choice` → worked through step by step → name + notation + rule → where it is used and why (own scene) → challenge as "A or B?" + harder one |

## 3. Daily procedure

1. `bash engine/setup.sh` and `cd remotion && npm install` (needs ffmpeg, python3, node, npm).
2. Read `content/lessons.md` (human feedback: obey it) and `content/topics.json`.
   GitHub: use REST only (`gh api ...`; GraphQL-based `gh pr`/`gh release` commands are blocked in Claude sessions).
   Feedback first: `gh api "repos/PBalla/mathsnopanic/pulls?state=closed&per_page=10"` → for PRs with `merged_at: null`
   whose head starts `draft/` and that aren't yet in lessons.md, read `gh api repos/PBalla/mathsnopanic/issues/<n>/comments`,
   append one imperative line per rejection to `content/lessons.md` (cite `#<n>`), and remake that topic today.
   Skip topics with an open PR (`gh api "repos/PBalla/mathsnopanic/pulls?state=open"`).
   Pick the topic per the strand rotation in lessons.md (first `"status": "todo"` whose strand hasn't had a video this cycle).
   If fewer than 10 are todo, append 10 new ones in the same style (Foundation/Ordinary-level, mixed strands). Maths topics only: no physics or other science (density, Ohm's law, forces…), even when it uses a formula.
   Refresh the report first, because GitHub may skip the 07:17 scheduled run: `bash scripts/refresh_report.sh` (starts the
   read-only `track.yml`, waits up to 5 min, pulls main). If it says the report is not fresh, carry on and tell the human how old it is.
   Read `content/report.md` (made by `publish/track.py`). If "Problems" lists anything, add one line about it to the final
   message to the human (allowed on top of the usual two lines). On Mondays also add one line with its "Tuesday re-post ideas".
   Never re-post anything yourself.
3. Pick today's **format** (section 2) and a main picture different from the last video.
4. Write `specs/<YYYY-MM-DD>-<slug>.json` (structure: `specs/examples/gallery.json` shows every element). Set `"theme"` (rule 13).
5. Check the facts: work every number in the script out in python. Every spoken number must be right.
6. Voice + timings: `python3 engine/make_video.py specs/<id>.json out/<id> --export` (writes `props.json`, `voice.wav`, `meta.json`).
7. Layout check: `node remotion/render.mjs out/<id> --stills`, then **look at** `out/<id>/contact.jpg`.
   Fix any overlap, clipping, empty or crowded scene. At most 3 rounds.
8. Full render (about 7 s per second of video on 2 CPUs; run it detached and poll, each shell call has a 10-minute limit and
   kills what it started; loudness is set to -14 LUFS here, so never add gain by hand):
   `setsid nohup node remotion/render.mjs out/<id> > out/<id>/render.log 2>&1 < /dev/null &` → wait for `video:` in the log.
9. **Validate** (max 2 fix rounds):
   `python3 qa/validate.py out/<id>`: objective metrics (frozen screen, empty scenes, words-vs-pictures, contrast, sound, pacing)
   into `out/<id>/qa/metrics.json` plus a review pack. Fix every `FAIL`.
   Then get an **independent** rating: spawn a fresh agent (Agent tool, general-purpose) with only this prompt:
   "Read qa/critic.md and follow it for out/<id>. Do not read specs/, AGENT.md or content/." It returns 1–10 scores,
   skip risks and top fixes (`out/<id>/qa/critic.json`).
   **Apply every top fix**, including ones that need a new or better element. Skip a fix only if it breaks a rule in
   section 1 or the chosen format, and list each skipped fix with the reason in the PR body. Re-render and re-rate with a
   *new* agent. Stop after 2 fix rounds, or earlier when the verdict is `ship`.
   **Pacing below 7 is a fail, whatever the overall score**: cut content, not only timings. If it is still below 7 after 2 rounds, open no PR; tell the human what is holding it back. Put the final score in the message to the human.
10. Open the draft for approval: `bash scripts/open_draft.sh <id>`
   (puts the video on a throwaway `media/<id>` branch, the spec on `draft/<id>`, and opens a PR). New or changed picture elements (`remotion/`, `engine/`, `qa/`, `AGENT.md`, `specs/examples/`) go into this same PR: the script adds them. Commit nothing else.
11. Send the human the video file plus the PR link, with one line on today's format and what's different.
   **Merging the PR = approval**: a GitHub Action then posts to YouTube, Instagram and TikTok.
   A PR closed with a comment = rejection. The next run must copy that feedback into `content/lessons.md`
   (one line, imperative) and then remake that topic.

## 4. Spec reference

```jsonc
{ "voice": "af_heart", "speed": 0.95, "theme": "chalkboard",   // chalkboard | notebook | neon | pop | clean | paper
  "meta": { "topic": "<topic id>", "strand": "<strand>", "format": "easy-first", "hook": "easy-question", "challenge_type": "real-world",
            "title": "<≤70 chars, curiosity, no exam names>", "description": "<1–2 lines + call to comment>",
            "tags": ["GCSE maths", "Junior Cycle maths", "..."], "answer": "<both challenge answers, for the human to pin>" },
  "scenes": [ { "id": "hook", "timer": true,                       // optional "transition" = the cut into this scene: swipe | lift | fade | zoom | wipe | iris | page | flip | spin | blinds
                "say":  [ { "t": "Spoken sentence.", "pause": 3.2, "mood": "curious" } ],   // pause = silence after the line, seconds
                "show": [ { "type": "spinner", ... }, ... ] } ] }
```

**Moods** (`mood` on a line): `warm` (default), `curious` (default for lines ending in "?"), `excited` (default for lines with "!"),
`calm` (serious or bad news). They change pitch movement, height, speed and loudness. Set one by hand when the punctuation doesn't say it.
The engine re-records any line that comes out too fast (any line above 165 words a minute) and leaves 0.35 s before the first word.

Elements stack top-to-bottom, centred, in the order listed; the renderer scales the stack up to fill the frame (or down to
fit). Set `"y"` (centre y in px, 0–1920) only when you must pin something. Captions sit at y ≈ 1500–1620: keep content above.
Common keys: `at` (when it appears), `until` (when it disappears), `anim` (`pop`|`fade`|`slide`|`none`;
default `pop`), `ding: true` (chime when it appears).
**Anchors** (for `at`, `until`, `land`, `highlight_at`, `fill_at`, `grow_at`, `point_at`, `draw_at`, `drive_at`, `deal_at`, `drop_at`,
`spin_at`, `pick_at`, `shake_at`, `hide_at`, `reveal_at`, `earn_at`, `merge_at`, `reveal[]`):
`"w:word"` (when that word is spoken; `"w:word#2"` for its 2nd occurrence; case-insensitive), `"l:1"` (when line 1 starts, 0-based),
`"end"` (when speech ends and the pause begins), or a number of seconds into the scene. Any of these
can take an offset: `"w:Only-0.2"`. A word anchor must be a word that is actually in that scene's `say`.

| type | keys (defaults) |
|---|---|
| `title` | `text`, `size` 120, `color` |
| `text` | `text`, `size` 50, `color` "muted" |
| `pill` | `text`, `color` "lime", `size` 60, `tilt` -3 |
| `coins` | `faces` ["H","T"], `size` 300, `spin` false, `land` anchor, `labels` ["coin 1","coin 2"] |
| `dice` | `faces` [3,1,5] (≤6), `size` 170, `roll` true |
| `rows` | `items` [{`icons`: ["coin:H","coin:T"] / ["die:5"] / ["icon:pizza"] / ["sweet:red"] / ["text:7"], `label`}], `headers`, `reveal` [anchor per row], `highlight` [row idx], `highlight_at`, `dim_others` true |
| `grid` | `n` 100, `cols` 10, `on` (lit count), `fill_at`, `fill_dur` 1.5, `label`, `color`, `counter` true |
| `bignum` | `to`, `from` 0, `prefix` ("€"), `suffix`, `commas` false, `decimals` 0, `label`, `count_dur` 1.2 |
| `bar` | `parts` [{`v`, `color`, `label`, `text`}], `grow_at` |
| `equation` | `text` with spaces between tokens: `"1/4 + 1/4 = 1/2"` (a/b → stacked fraction; `"6/10 = ?/5"` shows a pink ?), `"x^2"` (superscript), `size` 96, `caption` (the same rule in words, above the numbers; `caption_color` "yellow": use "lime" on light themes), `colors` ["cyan","cyan","white","orange",…] (one per token: match the picture), `tokens_at` [anchor per token] (builds up piece by piece), `highlight_at` |
| `steps` | `items` [{`big`, `small`, `at`}] |
| `triangle` | `opp`, `adj`, `hyp` labels, `angle` "θ", `highlight` ["opp","hyp"], `highlight_at` |
| `graph` | `fn` python expr in x ("x**2", "2*x+1", "sin(x)", "min(70, 15+7*x)"), `xrange` [-3,3], `yrange` [-1,9], `points` [[x,y]], `label`, `draw_at`, `ticks` [xstep, ystep] (numbers the axes + x/y names) |
| `ladder` | real-world right triangle: `wall` "wall"\|"building", `ratio` (height/length) 0.6, `len`, `height` ("? m" for a question), `angle`, `person` false, `grow_at` (ladder swings up), `base` "4 m" (distance from the wall, under the ground), `note` "cos 60° = 1/2" (a given fact, top right), `lean` true (starts upright and leans onto the wall), `highlight` ["len","height"], `highlight_at`; ~600 px tall |
| `ramp` | real-world cosine: a skate ramp of `len` 5 one-metre planks over `ground` 4 one-metre tiles (countable, to scale) with a board rolling down (`roll_at`, `roll_every` 2.6 s). `len_label`, `ground_label` ("? m" = one pink dashed strip, not countable), `angle` "θ", `count_at` [tiles, planks] (numbers pop onto them), `rise_at` (starts flat, tilts up, its ground shrinks) + `lost` true (dashed outline of the ground it no longer covers), `angle_at` (θ appears then; with `angle_pulse` true it was there and pulses), `from_len` 5 + `from_label` "5 m" + `extend_at` (a second piece snaps on, same angle), `group` 5 + `ground_group` 4 + `split_at` (planks coloured in groups) + `ground_at` [anchor per group] (tiles drop in) + `ground_total` (label after the last group), `names` ["ADJACENT","HYPOTENUSE"] + `labels_at` [ground, ramp] (labels turn into names), `tilt` 65 + `tilt_at` (gets steeper, degrees; the blue ground strip shrinks) + `ghost` true (dotted old position), `hide_ground`, `highlight` ["ground","len"], `highlight_at`; 740 px tall |
| `wordfrac` | a rule as a stacked fraction in words: `left` "cos θ =", `top` "adjacent" (blue) at `top_at`, `bottom` "hypotenuse" (orange) at `bottom_at` (the words fly in from the `ramp` above), `size` 84 |
| `crane` | real-world cosine: a crane with a crate. `len` "20 m" (arm), `deg` 60, `angle` "60°", `grow_at` (arm swings up), `reach` "? m", `half_at` (half of the arm folds down onto the ground distance: cos 60° = 1/2, so only use it with 60), `highlight_at` + `reach_total` "10 m" (turns lime), `load_at` (crate is lowered); 780 px tall |
| `coaster` | real-world gradient: a roller coaster whose slope goes `up` 9 blue bricks for `along` 3 orange tiles (countable, to scale). `up_label` "9 m" ("? m" = one pink dashed bar, not countable), `along_label`, `up_at`, `along_at` (they build up then), `share_at` [anchor per tile] (the bricks slide into equal steps, each tile marked 1, its bricks counted and labelled "4 up, 1 along": needs `up` ÷ `along` to be whole, and different from `along`, or the number of steps gets mixed up with their height), `ask_at` (pink "?" on the first step), `compare` 2 + `compare_at` (the steps make way for a purple slope with that gradient, next to the red one, each with its number), `highlight_at` (bricks and tiles pulse), `mini` true (purple, 70 px per metre), `note` "GRADIENT = 2" + `sign_at` (pink card, top left). Train: `run_at`, `climb` 2.3 s to the top, `run_from` 0–1 (starts part-way up), `run_every` 4.4 s; 880 px tall, 365 + 70 per metre with `mini` |
| `safeladder` | real-world gradient: a ladder on a wall, `up` 4 numbered blue bricks for `along` 1 numbered orange tiles (to scale), `up_at`, `along_at`, `wobble_at`, `slip_at` (it slides down the wall); 760 px tall |
| `roadhill` | real-world gradient: a road that climbs `up` 1 m for every `along` 10 m (to scale), `along_at`, `up_at`; `flat` true = no climb. Car: `drive_at`, `drive_dur` 4, `drive_from` 0–1. Warning sign `sign` "10%" pops up at `sign_at`; with `sign_from` "?" it is there from the start and flips then; 780 px tall, 600 with `flat` |
| `paint` | real-world ratio: `red` 6 and `blue` 8 paint tins (countable, big count on the left; `red_at`, `blue_at` drop them in), which make one purple. `groups` 2 + `pots_at` [anchor per group] (the tins slide into equal groups, each labelled "3 : 4"; both numbers must divide by `groups`). `wall` true + `wall_h` 300 (wall in the purple of `wall_mix` [6,8]), `scratch` true (+ `scratch_at`: a skateboard flies past and scratches it), `patch_at` (a roller paints over the scratch with *this* mix: same ratio as `wall_mix` = invisible patch + tick, any other = wrong colour + cross). `flow_at` (paint drops rise from the tins into the wall: this mix made it), `take` 5 + `take_at` (that many tins fall off each row, the counts and the patch colour change: the "just subtract" mistake), `mixed_at` (with `groups`: each group's tins melt into one bucket of purple), `hint_at` (dashed line through the middle of the rows: even counts only), `nums` false (no counts). Leave out `red`/`blue` for the wall alone; 340 px tall, +100 with `groups`, + 0.9 × (`wall_h` + 56) with `wall` |
| `ratio` | a ratio made simpler: `from` [6,8] above `to` [3,4] with a "÷ `by`" arrow down each side: `top_at` (left arrow, then the left number), `bottom_at` (right), `highlight_at` (bottom ratio pulses), `caption` + `caption_at` (the rule in words inside the card); red : blue like `paint`; 560 px tall, 720 with `caption` |
| `squash` | real-world ratio, scaling up: `squash` 1 orange glass to `water` 4 (`squash_at`, `water_at`), then `more_at` shows `more` 2 glasses of squash and a pink "?" for the water; 620 px tall |
| `outline` | real-world perimeter: a rectangle whose edges fill in clockwise (top, right, bottom, left). `kind` "window" (fairy lights) \| "garden" (fence) \| "pitch" (football pitch), `w`, `h` (numbers, drawn to scale), `unit` "m", `sides` [4 labels; "" hides one, "?" turns pink], `labels_at` [anchor per label], `reveal` [anchor per edge], `trace_dur` 0.55, `lit` true (all on), `chase` true (lights run round), `lap` seconds per lap (a glowing bulb, or `lap_icon`, travels round the edge from `drive_at`: use it under timers), `count` true (running total in the middle) or `total` text, `flash` [edge idx] + `flash_at` (pink until that label appears, then lime), `inside` [icon names], `highlight_at` (total turns lime); ~740 px tall |
| `pizza` | real-world fractions: a pizza cut into `slices` 8 equal parts, clockwise from the top. `gone` (the last N slices are missing; dashed gaps show where), `eat_at` (they fly off then; without it they are gone from the start), `group` 2 + `merge_at` (the cuts inside each group glow pink, then vanish: the same pizza in fewer, bigger slices; `gone` must be a multiple of `group`), `count_at` [anchor per slice left] (number badges, on the merged slices once merged), `size` 620 (px across) |
| `clock` | clock face: the minute hand sweeps from 12 to `minutes` 30 and shades that part of the hour. `sweep_at`, `sweep_dur` 1.4, `highlight_at` (shaded part pulses), `size` 620 |
| `chocolate` | chocolate bar of `cols` 4 x `rows` 3 squares on gold foil, with a moving shine. `open_at` (the wrapper slides off), `gone` + `snap_at` (the last N squares drop off, dashed gaps stay); ~560 px tall |
| `simplify` | big fraction → simpler fraction with curved "÷ n" arrows: `from` "6/8", `to` "3/4", `by` 2, `top_at`, `bottom_at` (arrow draws, then that number pops in), `highlight_at` (answer turns lime); 640 px tall |
| `taxi` | real-world fare: taxi on a road + fare meter. `fare` ("€3", "€?" turns pink), `km` (text under the meter), `meter_label` "FARE", `drive_at` (car rolls in), `highlight_at` (meter turns lime); ~420 px tall |
| `share` | real-world sharing: sweets or € coins dealt into named bags. `counts` [4,8], `parts` [1,2] (deal order), `names`, `item` "sweet"\|"coin", `totals` (text under each bag; "?" hides that bag in pink), `deal_at`, `deal_dur` 1.6, `highlight_at`; ~520 px tall |
| `savings` | real-world money over time: piggy bank or bike + one € coin per year. `kind` "piggy"\|"bike", `start` ("€100": on the piggy / bike price tag), `years` ["+€10", …] ("?" hides that coin in pink), `label` ("SAVINGS", "LOAN"), `total` (text under; "?" turns pink), `note` (big pink text on the right when `years` is empty, e.g. "? years"), `drop_at`, `drop_dur` 1.5, `highlight_at`; ~520 px tall |
| `spinner` | real spinner wheel (wheel turns with motion blur, pointer fixed on top, peg ticks): `sectors` [{`color`, `label`}] (equal parts), `size` 560, `spin_at`, `spin_dur` 3, `turns` 4, `land` (sector idx under the pointer at the end), `land_pos` .5, `reveal` [anchor per sector] (numbers 1..n pop in), `highlight` [idx], `highlight_at` (glow; others fade) |
| `bag` | glass jar of 3D sweets with exact colours: `sweets` ["red","cyan","yellow","lime","purple","orange"] ("?" = grey mystery sweet), `label`, `total` ("?" turns pink), `fill_at`, `fill_dur` 1.2 (sweets drop in through the neck), `pick` idx + `pick_at` (jar tilts, that sweet arcs out and lands on the table with a ding), `highlight` colour + `highlight_at`, `shake_at`, `hide_at` (glass frosts over); ~820 px tall |
| `notes` | real-world interest: a bank with a running total + `n` 10 notes of €`note` 10; each note earns one €`coin` 1 (so 10%). The last `green` 0 notes are green (interest). `fill_at` (notes drop in), `earn_at` + `earn_dur` 1.2 (a coin pops on each note, "+€n" counts), `earned` true (coins already there), `merge_at` (coins fly together into one new green note, total goes up), `shake_at` (notes hop one after the other: "count them"), `highlight_at` (green notes and their coins grow, the rest fades); max 12 notes, ~720 px tall |
| `growth` | a € value growing year by year: columns to scale, each year's added part in its own colour. `values` [100, 110, 121] ("?" = pink dashed column), `labels` ["Start","Year 1",…], `links` ["+10%","+10%"] (tags between columns), `icon` (object on top of each column; an icon name or "game_case"), `color` "red" (debt), `reveal` [anchor per column], `highlight_at` (last column turns lime); 640 px tall, 780 with `icon` |
| `numberline` | `from`, `to`, `step`, `point`, `point_at`, `label` |
| `hill` | real-world rounding: a football on a grassy hill between two numbers, digits 1–9 along the slope, 5 at the very top. `from` "4", `to` "5" (signs at the two ends; "?" turns pink), `balls` [8] (digit each ball sits on), `labels` ["4.8"] (bubble over the ball), `mark` 1 (last N characters of the bubble in pink: the digit that decides), `mark_digit` 7 (that digit on the slope in pink), `balls_at` [anchor], `rolls_at` [anchor] (under 5 it rolls back, 5 or more it rolls on), `zones_at` [left, right] (digits 1–4 / 5–9 light up), `highlight_at` (the sign the last ball reaches turns lime), `digits` true, `look` "grass"\|"snow"\|"sunset" (change it when the hill comes back), `enter_at` (first ball rolls up from the left; with `settle_at` it teeters on the top until then), `signs_at` [left, right], `keep_at` (the part of the bubble before `mark` is underlined: the digits you keep); 690 px tall |
| `crowd` | a crowd and one vehicle: `n` 24 faces (`icon`, `cols` 8), `vehicle` "bus" with a `seats` "10 seats" card, `drive_at` (bus pulls in), `board` 10 + `leave_at` (that many hop on, the bus leaves and the next one pulls in); 560 px tall |
| `lineup` | numbered things that line up (order, median): `values` [7,2,5] (all different, odd count; "?" = pink mystery one, keeps its place), `kind` "penguin" (on an ice floe; size grows with the number, or `same` true = all one size, so the picture doesn't give the order away) \| "phone" (screen fills up; `unit` "hours", `max`) \| "house" (price tag above each, `labels` ["€300k", …], `flash` 1000 + `flash_at`: that house hops, pink tag; `mansion` 1000 = that one is drawn as a mansion), `shuffle` [7,2,5] + `shuffle_at` (they hop to this order), `sort_at` (they hop into order, smallest first), `spot_at` (pink marker on the middle place), `out_at` [anchor per pair] (both ends get crossed off, outside in), `mid_at` (the middle one jumps, turns lime), `change` [9,12] + `change_at` (one value changes), `no` "1" (numbered badge for the end challenges); 640 px tall |
| `price` | real-world price change: an `icon` with a swinging price tag. `prices` ["€40","€50"] ("€?" turns pink) and `flip_at` [anchor per change] (the tag flips, the old price stays above it, crossed out; without `flip_at` the last price shows), `badges` ["", "+25%"] (one per price; "?" or minus = pink) + `badge_at`, `highlight_at` (tag turns lime). Optional coins under it: `coins` 4 (old price), `coin` "€10" (value of each), `extra` 1 (green, next to them), `extra_at` (drops in; a pink "?" until then), `old_at` (old-price coins hop and glow), `match_at` (the old coins get numbered one by one: "1 extra out of 4 coins"; `matched` true = already numbered), `pulse_at` (extra coin pulses), `glow` true (light behind the object: use it in hooks), `roll_at` (object rolls in), `no` "1" (numbered badge for the end challenges). `trail` true (no coins): every change stays below as a chain €10 → +50% → €?; 440 px tall, 640 with `trail`, 760 with coins |
| `icon` | 3D object(s) from `remotion/public/icons/` (Fluent Emoji 3D): `name` (file stem, e.g. "taxi", "pizza", "cloud_with_rain", "mobile_phone", "money_bag", "pig_face", "stopwatch", "thermometer", "shopping_cart", "birthday_cake", "soccer_ball", "ladder", "house"; `ls remotion/public/icons`), `size` 300, `count` 1 (row of N), `label`, or `name` "game_case" (drawn box of a rare video game, big label), `anim` "bob"\|"still" |
| `choice` | 2–3 big option cards (A/B/C) that bob while the viewer decides, then the right one lights up with a tick: `options` ["1/2","1/4"] (equation syntax), `correct` idx, `reveal_at` (anchor, usually on the spoken answer), `think_at` (usually "end") + `think_dur` 3 (3-2-1 countdown ring between the cards), `size` 120 |
| `cta` | `text` "COMMENT YOUR ANSWER" (bouncing pill + arrow) |
| `spacer` | `h` px |

Colours (names only, never RGB): `white` = main text (dark ink), `muted` = secondary text, `lime`/`green` = answers and wins,
`pink`/`red` = questions and challenges, `cyan`/`blue`, `yellow`, `orange`, `purple`, `dim`. Pink pills for questions and
challenges, lime for answers and wins.

## 5. QA checklist (all must pass before opening the PR)

- [ ] The flow of rule 2 is complete: simple example → harder one worked through → name and rule → practical scene (where and why) → two challenges. Opening question is not a giveaway.
- [ ] Format arc followed; `meta.format`, `meta.hook`, `meta.challenge_type` set.
- [ ] A correct answer for the viewer inside the first 15 s; nothing makes them feel wrong.
- [ ] Every number spoken or shown is correct (checked in code).
- [ ] Every question has ≥ 3 s thinking time with a timer or a `choice` (not the two end challenges: no timer, no gap).
- [ ] Every named object is drawn and acts out the words; no "Real life" label.
- [ ] No overlap or clipping, nothing hidden under the captions, in `contact.jpg`.
- [ ] One idea; the rule sentence is said; both challenges answerable/drawn, different kinds of question, at least one with A/B(/C) options.
- [ ] `theme` differs from the previous video; the opening line is not rushed; at least 3 moods.
- [ ] Validator: 0 FAIL. Critic run, fixes applied or listed as skipped with reasons.
- [ ] Title has no exam-board names; tags do.
