# Shorts Studio: agent brief

You make one vertical maths Short per run (30–50 s) for UK and Irish teens (13+) who find maths hard
(GCSE Foundation, Junior Cycle, Leaving Cert Ordinary). You write a **script**, then a JSON **spec**. The engine makes the voice
(Python, Kokoro) and the **Remotion renderer** (`remotion/`) draws the video in the soft-3D house style. A human approves every
video before it is posted. **Model to copy: `specs/2027-01-02-ratio-squash.json`** (story, length, one picture, calm sound).

## 1. Rules for every video

1. **Script first, pictures second.** Write the whole narration as plain text, as if you were explaining it to one 13-year-old
   sitting next to you, before you think about elements. Then do the *explain-back test*: reading only the words, could that teen
   say in one sentence what they learned, and would they say "wait, really?" once? If not, rewrite. Never repair a weak script with more pictures.
2. **One surprise.** Open on a situation where the obvious guess is wrong or the answer is unexpected, and that needs no set-up
   ("Yours has double the squash, so it's stronger… right?"). The maths is the reason for the surprise. Be kind about the wrong guess: "Nope!" is fine, "you're wrong" is not.
3. **Say what it's about straight away.** The first line names the topic in everyday words ("Ratios can trick you!") and the question is on
   screen from the first frame (a pink pill). Everything the viewer needs to guess is said and shown within about 8 s.
4. **The flow:** topic + situation → question + 3 s timer → the surprise → *why*, acted out by the picture → the proper name and the short notation → one question for the comments.
5. **One picture all the way through.** One familiar thing (two drinks, two tables of pizza) carries the whole story and changes in front of
   the viewer; no new picture for the example, the rule or the challenge. Use `"cut": "none"` where the picture simply carries on.
6. **Short:** 70–100 spoken words, 4–6 scenes. Whole, natural sentences, the way people talk: never clipped note-form ("Six becomes three. Same purple!").
7. **Show, then name.** The viewer sees it happen first; the school name comes right after, in one short line ("That's called simplifying a ratio."), with a pill and the notation.
8. **One question at the end**, answerable from the screen with what was just shown, slightly different from the example (not the same numbers again), and
   fun to argue about ("Stronger than mine, or weaker?"). No timer, no answer in the video; the answer goes in `meta.answer`. Never two challenges.
9. **Voice only:** `"sfx": false` in every spec. No effects, no music.
10. **Calm pace:** `"speed": 0.95`, 0.3–0.5 s between lines, about 1 s after the surprise and after the name; at least 3 moods. Sentences under 14 words. If it runs long, cut words, never pauses.
11. **Draw what you say**, countable and to scale. If nothing fits, add one element to `remotion/src/elements.tsx` in the same draft PR (one PR per run).
12. **Mental-maths numbers only.** No number that could be mistaken for the answer, and the answer stays in one form. No history, famous names or exam-board names on screen (exam names go in tags only). Never say or show "Real life".
13. **Clear screen:** at most 3 elements per scene, labels at least 56 px, nothing below the captions' top edge (y ≈ 1400).
14. **Variety between videos:** a different main picture from the last video, and the next background theme in this order, wrapping round: `chalkboard` → `notebook` → `neon` → `pop` → `clean` → `paper`.

## 2. Kinds of surprise (pick what suits the topic; no fixed rotation)

Set `meta.format` to one of these and `meta.hook` to a short label, so views can be compared later.

| `meta.format` | The idea | Example |
|---|---|---|
| `which-one` | two things, the obvious pick is wrong or they turn out equal | whose squash is stronger? 2 pizzas for 4, or 3 pizzas for 9? |
| `hidden-maths` | something they already know or see is the topic | "how many 2s make 16?" is a log; this video is a 9 : 16 ratio |
| `grows-odd` | a simple repeat ends somewhere unexpected | up 50% then down 50% is not back to the start |
| `why-wrong` | the tempting shortcut visibly breaks | add 2 to both sides of a photo and the face gets squashed |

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
3. Write **three** different ideas for the topic (one line each: the surprise and the picture), pick the one a teen would repeat to a friend, and write its full
   script in plain words. Do the explain-back test (rule 1). Put the two ideas you didn't use in the PR body.
4. Turn the script into `specs/<YYYY-MM-DD>-<slug>.json` (structure: `specs/examples/gallery.json` shows every element). Set `"theme"` (rule 14) and `"sfx": false`.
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
   Fix by making things clearer, shorter or fewer: **never add a scene, picture or line to satisfy the critic**. Skip a fix that breaks a rule in
   section 1, and list each skipped fix with the reason in the PR body. Re-render and re-rate with a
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
{ "voice": "af_heart", "speed": 0.95, "sfx": false, "theme": "chalkboard",   // sfx false = voice only; chalkboard | notebook | neon | pop | clean | paper
  "meta": { "topic": "<topic id>", "strand": "<strand>", "format": "which-one", "hook": "whose-is-stronger", "challenge_type": "compare",
            "title": "<≤70 chars, curiosity, no exam names>", "description": "<1–2 lines + call to comment>",
            "tags": ["GCSE maths", "Junior Cycle maths", "..."], "answer": "<the answer to the end question, for the human to pin>" },
  "scenes": [ { "id": "hook", "timer": true, "timer_label": "mine or yours?",                       // optional "transition" = the cut into this scene: swipe | lift | fade | zoom | wipe | iris | page | flip | spin | blinds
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
`"end"` (when speech ends and the pause begins), or a number of seconds into the scene. `"cut": "none"` on a scene = the picture carries on without a transition. Any of these anchors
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
| `glasses` | real-world ratio: drinks as countable layers, 1 layer = 1 cup, all to the same scale. `items` [{`name` "MINE", `squash` 1, `water` 4}, …] (two glasses; counts are written underneath), `squash_at` / `water_at` [anchor per glass] (layers drop in; -9 = already full), `mix_at` (layers blend to the drink's true colour: same ratio = same colour), `split_at` (the last glass pours half into a second glass; its counts must be even) + `again_at` (the old glass shrinks to the same size), `highlight_at` (lime rims), `u` 48 px per cup, `w` 220. Always set `"y": 860`: that is where the glasses *stand*; labels go 220 px below |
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

- [ ] Explain-back test passed on the words alone; there is one real "wait, really?" moment.
- [ ] The first line says what it's about; the question is on screen from the first frame.
- [ ] Flow of rule 4 complete; one picture carries it; 70–100 words; 30–50 s.
- [ ] Every number spoken or shown is correct (checked in code); the surprise is true, not a trick of wording.
- [ ] One thinking timer of about 3 s after the question; one comment question at the end, answerable from the screen.
- [ ] Voice only (`"sfx": false`); at least 3 moods.
- [ ] No overlap or clipping, nothing hidden under the captions, in `contact.jpg`.
- [ ] `theme` and main picture differ from the previous video; title has no exam-board names, tags do.
- [ ] Validator: 0 FAIL. Critic run, fixes applied or listed as skipped with reasons.
