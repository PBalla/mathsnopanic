#!/usr/bin/env python3
"""Shorts validator, part 1: objective UX/UI metrics + a review pack for the independent critic.

    python3 qa/validate.py out/<id> [specs/<id>.json]

Reads the rendered video (video.mp4), timeline.json and the spec. Writes:
  out/<id>/qa/metrics.json     every metric, each with value, target and pass/warn/fail
  out/<id>/qa/review_sheet.jpg 3 frames per scene (start / middle / end) with the spoken words under them
  out/<id>/qa/transcript.md    timed transcript, one block per scene (what the viewer hears)
Exit code 0 always; the verdict is in metrics.json ("fails" list). The critic (qa/critic.md) reads only the
review pack + metrics, never the spec reasoning, so it judges what a viewer would actually see and hear.
"""
import json, math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "engine"))

W, H = 1080, 1920
CAPTION_TOP = 1400
# words in the script that promise a specific picture -> element types that deliver it
PROMISES = {
    "spinner": {"spinner"}, "spin": {"spinner"}, "coin": {"coins"}, "coins": {"coins"}, "dice": {"dice"}, "die": {"dice"},
    "sweet": {"bag", "share"}, "sweets": {"bag", "share"}, "bag": {"bag", "share"}, "ladder": {"ladder", "safeladder"}, "ladders": {"ladder", "safeladder"}, "ramp": {"ramp"}, "crane": {"crane"}, "coaster": {"coaster"}, "coasters": {"coaster"}, "track": {"coaster"}, "road": {"roadhill"}, "roads": {"roadhill"},
    "squash": {"glasses"}, "glasses": {"glasses"}, "drink": {"glasses"}, "wall": {"ladder"}, "building": {"ladder"}, "taxi": {"taxi"}, "fare": {"taxi"}, "piggy": {"savings"},
    "bike": {"savings"}, "graph": {"graph"}, "line": {"graph", "numberline", "lineup:penguin", "lineup:phone", "lineup:house"}, "penguin": {"lineup:penguin"}, "penguins": {"lineup:penguin"}, "house": {"lineup:house"}, "mansion": {"lineup:house"}, "phone": {"lineup:phone"}, "phones": {"lineup:phone"}, "triangle": {"triangle", "ladder"},
    "squares": {"grid", "chocolate"}, "grid": {"grid"}, "thermometer": {"numberline"}, "share": {"share", "bag"},
    "window": {"outline:window"}, "lights": {"outline:window"}, "fence": {"outline:garden"}, "garden": {"outline:garden"}, "pitch": {"outline:pitch"},
    "pizza": {"pizza"}, "slice": {"pizza"}, "slices": {"pizza"}, "clock": {"clock"}, "chocolate": {"chocolate"},
    "bank": {"notes"}, "note": {"notes"}, "notes": {"notes"},
    "ball": {"hill", "icon:basketball", "icon:soccer_ball"}, "hill": {"hill", "roadhill"}, "kids": {"crowd"}, "bus": {"crowd"}, "buses": {"crowd"},
}
ILLUSTRATIONS = {"coins", "dice", "grid", "bar", "triangle", "graph", "ladder", "taxi", "share", "savings",
                 "numberline", "spinner", "bag", "rows", "pizza", "clock", "chocolate", "notes", "growth", "hill", "crowd", "ramp", "crane", "coaster", "roadhill", "safeladder", "glasses"}
REAL_WORLD = {"coins", "dice", "ladder", "taxi", "share", "savings", "spinner", "bag", "pizza", "clock", "chocolate", "notes", "hill", "crowd", "ramp", "crane", "coaster", "roadhill", "safeladder", "glasses"}


def picture(e):
    """The picture an element draws, or None. Each `icon` object is its own picture ("icon:ticket")."""
    if e["type"] == "icon": return f"icon:{e.get('name', '')}"
    if e["type"] == "price": return f"icon:{e.get('icon', '')}"                      # a thing with a price tag
    if e["type"] == "outline": return f"outline:{e.get('kind', 'window')}"          # window, garden and pitch are different objects
    if e["type"] == "lineup": return f"lineup:{e.get('kind', 'penguin')}"           # penguins and phones are different objects
    return e["type"] if e["type"] in ILLUSTRATIONS else None


def draws(word, pics):
    """Is the object `word` drawn by one of `pics`? Its own element, or an icon named after it (taxi -> icon:taxi)."""
    one = word[:-1] if word.endswith("s") else word
    return bool(PROMISES[word] & pics) or any(p.startswith("icon:") and one in p[5:].split("_") for p in pics)


def item(value, ok, target, warn=False, note=""):
    return {"value": value, "target": target, "status": "pass" if ok else ("warn" if warn else "fail"), "note": note}


def lum(c):
    def ch(v):
        v /= 255; return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = c[:3]; return .2126 * ch(r) + .7152 * ch(g) + .0722 * ch(b)


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + .05) / (lb + .05)


def frames(video, fps=4):
    """Downscaled grey frames (270x480) at `fps` for motion analysis."""
    cmd = ["ffmpeg", "-loglevel", "error", "-i", video, "-vf", f"fps={fps},scale=270:480,format=gray", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, 480, 270).astype(np.float32)


def grab(video, t):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", video, "-frames:v", "1",
                          "-vf", "scale=360:640", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return Image.frombytes("RGB", (360, 640), raw)


def loudness(video):
    r = subprocess.run(["ffmpeg", "-i", video, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.search(r"mean_volume: (-?[\d.]+) dB", r); p = re.search(r"max_volume: (-?[\d.]+) dB", r)
    return (float(m.group(1)) if m else None, float(p.group(1)) if p else None)


def main():
    out = sys.argv[1].rstrip("/"); vid = os.path.basename(out)
    spec_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "specs", f"{vid}.json")
    spec = json.load(open(spec_path)); tl = json.load(open(f"{out}/timeline.json"))
    video = f"{out}/video.mp4"; qa = f"{out}/qa"; os.makedirs(qa, exist_ok=True)
    scenes = spec["scenes"]; M = {}
    # theme colours come from the renderer (remotion/src/themes.json); a spec without a theme is "paper"
    RT = json.load(open(os.path.join(ROOT, "remotion", "src", "themes.json"))); tname = spec.get("theme", "paper"); rt = RT.get(tname, RT["paper"])
    rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
    base = {"lime": "#1a8f4e", "pink": "#ea3c72", "red": "#e2304a", "cyan": "#2e78eb"}
    theme = {"bg": rgb(rt["bg"]), "size": 1.0, "col": {"white": rgb(rt["ink"]), "muted": rgb(rt["muted"]), **{k: rgb(rt["text"].get(k, v)) for k, v in base.items()}}}

    # ---------------- pacing
    total = tl["total"]; lens = [s["end"] - s["start"] for s in tl["scenes"]]
    words = sum(len(l["text"].split()) for l in tl["lines"])
    talk = sum(l["end"] - l["start"] for l in tl["lines"])
    M["duration_s"] = item(round(total, 1), 28 <= total <= 55, "28-55 s")
    M["longest_scene_s"] = item(round(max(lens), 1), max(lens) <= 12, "<= 12 s", warn=max(lens) <= 14,
                                note=scenes[lens.index(max(lens))].get("id", ""))
    wpm = words / max(1e-6, talk) * 60
    M["speech_wpm"] = item(round(wpm), 120 <= wpm <= 170, "120-170 words/min while talking (gaps excluded)")
    pace = [(len(l["text"].split()) / max(1e-6, l["end"] - l["start"]) * 60, l["text"]) for l in tl["lines"]]; fast = max(pace)
    M["fastest_line_wpm"] = item(round(fast[0]), fast[0] <= 195, "<= 195 words/min on every line (very short lines measure high)", note=fast[1])
    M["words_total"] = item(words, words <= 110, "<= 110 spoken words (70-100 is best): if it runs long, cut words, never pauses")
    # the teaching part = everything before the end challenges
    nt = next((i for i, s in enumerate(scenes) if str(s.get("id", "")).startswith("chall")), max(1, len(scenes) - 2))
    rushed = [scenes[i].get("id", i) for i in range(nt) if tl["scenes"][i]["end"] - max(l["end"] for l in tl["lines"] if l["scene"] == i) < 0.68]
    M["breathing_pauses"] = item(rushed, not rushed, ">= 0.7 s of silence after every teaching scene")
    cuts = [sc.get("transition") or rt["transitions"][i % len(rt["transitions"])] for i, sc in enumerate(scenes[1:]) if sc.get("cut") != "none"]                        # "cut": "none" = the picture carries on
    swipes = sum(c == "swipe" for c in cuts); twice = [a for a, b in zip(cuts, cuts[1:]) if a == b]
    M["transitions"] = item(cuts, swipes <= max(1, len(cuts) / 3) and not twice, "at most a third swipes, never the same twice in a row")
    M["scene_count"] = item(len(scenes), len(scenes) <= 7, "<= 7 scenes")
    first_q = next((l["end"] for l in tl["lines"] if "?" in l["text"]), None)
    on0 = any("?" in str(e.get("text", "")) and e.get("at", 0) in (0, None) for e in scenes[0].get("show", []))      # the question is on screen from the first frame
    M["question_on_first_frame"] = item(on0, on0, "a pill/title with the question from the first frame")
    M["first_question_at_s"] = item(round(first_q, 1) if first_q else None, bool(first_q) and first_q <= 9, "question asked aloud within 9 s")
    first = tl["lines"][0]; fw = len(first["text"].split()) / max(1e-6, first["end"] - first["start"]) * 60
    M["first_line_wpm"] = item(round(fw), fw <= 175, "<= 175 words/min on the opening line")
    M["voice_moods"] = item(sorted({l.get("mood", "") for l in tl["lines"]}), len({l.get("mood") for l in tl["lines"]}) >= 3, ">= 3 different voice moods")
    # thinking time = a timer, or a `choice` with a countdown ring (`think_at`) and >= 3 s of silence (the pick-one format, AGENT.md rule 3)
    timers = [s for s in scenes if s.get("timer") or (any(e["type"] == "choice" and "think_at" in e for e in s.get("show", [])) and s["say"][-1].get("pause", 0) >= 3)]
    M["thinking_timers"] = item(len(timers), len(timers) >= 1, ">= 1 timed pause (timer, or choice with a countdown + 3 s)")

    # ---------------- motion (does something move, or is the screen frozen?)
    fps = 4; fr = frames(video, fps)
    diff = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))           # mean abs grey change per step
    still = diff < 0.35
    timer_spans = []
    for si, sc in enumerate(scenes):
        if sc.get("timer"):
            last = [l for l in tl["lines"] if l["scene"] == si][-1]; timer_spans.append((last["end"], tl["scenes"][si]["end"]))
    def in_timer(t): return any(a <= t <= b for a, b in timer_spans)
    run, longest, at = 0, 0, 0
    for i, s in enumerate(still):
        t = (i + 1) / fps
        run = run + 1 if (s and not in_timer(t)) else 0
        if run > longest: longest, at = run, t
    M["longest_frozen_s"] = item(round(longest / fps, 2), longest / fps <= 3.0, "<= 3 s with no visual change (captions count)",
                                 warn=longest / fps <= 4.5, note=f"ends at {at:.1f}s")
    # broken render: frame made of a repeated tile (seen with parallel Chromium rendering). A tiled frame matches itself
    # shifted by a fifth of its height and width; a real frame doesn't.
    def period_err(f): return min(np.abs(f[p:] - f[:-p]).mean() for p in range(40, 241, 2))
    tiled = [i / fps for i, f in enumerate(fr[::2]) if f.std() > 8 and period_err(f) < 1.5]
    tiled = [t * 2 for t in tiled]
    M["tiled_frames"] = item(len(tiled), not tiled, "0 frames made of a repeated tile (render glitch)",
                             note=", ".join(f"{t:.1f}s" for t in tiled[:8]))
    first_move = next((i / fps for i, d in enumerate(diff) if d > 0.6), None)
    M["first_motion_s"] = item(first_move, first_move is not None and first_move <= 1.0, "something moves within 1 s")
    per_scene_motion = []
    for si, s in enumerate(tl["scenes"]):
        a, b = int(s["start"] * fps), max(int(s["start"] * fps) + 1, int(s["end"] * fps) - 1)
        per_scene_motion.append(round(float(diff[a:b].mean()) if b > a else 0, 2))
    # visual coverage: share of the content area that is not background, at each scene's midpoint
    cover = []
    for si, s in enumerate(tl["scenes"]):
        f = fr[min(len(fr) - 1, int((s["start"] + s["end"]) / 2 * fps))]
        area = f[int(230 / 4):int(1330 / 4), :]; bg = np.median(area)
        cover.append(round(float((np.abs(area - bg) > 18).mean()), 3))
    sparse = [scenes[i].get("id", i) for i, c in enumerate(cover) if c < 0.035]
    M["sparse_scenes"] = item(sparse, len(sparse) <= 2, "<= 2 scenes that are mostly empty paper/background", warn=len(sparse) <= 4)

    # ---------------- illustration: do the pictures match the words, and vary?
    types_per_scene = [[e["type"] for e in sc.get("show", [])] for sc in scenes]
    pics_per_scene = [{picture(e) for e in sc.get("show", [])} - {None} for sc in scenes]
    # option cards (`choice`) fill a scene but are not a picture of anything
    text_only = [scenes[i].get("id", i) for i, ps_ in enumerate(pics_per_scene) if not ps_ and "choice" not in types_per_scene[i]]
    M["text_only_scenes"] = item(text_only, len(text_only) <= 4, "<= 4 scenes with no picture (only text/pills/equations)",
                                 warn=len(text_only) <= 6)
    broken = []
    for si, sc in enumerate(scenes):
        said = {re.sub(r"[^a-z]", "", w.lower()) for l in sc["say"] for w in l["t"].split()}
        have = set(types_per_scene[si])
        for w in said:
            if w in PROMISES and not draws(w, pics_per_scene[si]):
                # a picture said in a scene may be drawn in the scene right before (e.g. "this spinner" after it appeared)
                if not (si and draws(w, pics_per_scene[si - 1])): broken.append(f"{sc.get('id', si)}: says '{w}' but shows {sorted(have) or 'nothing'}")
    M["says_but_not_shown"] = item(broken, not broken, "every object named in the script is drawn on screen")
    kinds = set().union(*pics_per_scene)
    M["illustration_kinds"] = item(sorted(kinds), 1 <= len(kinds) <= 2, "one picture carries the video (2 at most)")
    taught = set().union(*pics_per_scene[:nt])
    M["teaching_pictures"] = item(sorted(taught), len(taught) <= 2, "<= 2 picture types before the end question")
    real = {k for k in kinds if k in REAL_WORLD or k.startswith(("icon:", "outline:", "lineup:"))}
    M["real_world_pictures"] = item(sorted(real), bool(real), ">= 1 real-world object drawn")
    prev = sorted(p for p in os.listdir(os.path.join(ROOT, "specs")) if p.endswith(".json") and p < os.path.basename(spec_path))
    if prev:
        ps = json.load(open(os.path.join(ROOT, "specs", prev[-1])))
        pk = {picture(e) for sc in ps["scenes"] for e in sc.get("show", [])} - {None}
        jac = len(kinds & pk) / max(1, len(kinds | pk))
        M["same_pictures_as_last_video"] = item(round(jac, 2), jac <= 0.5, "<= 0.5 overlap of picture types with the previous video",
                                                warn=jac <= 0.65, note=f"previous: {prev[-1]} {sorted(pk)}")
        t0 = ps.get("theme", "paper")
        M["theme_rotated"] = item(tname, tname in RT and tname != t0, "a known theme, different from the previous video", note=f"previous: {t0}")
        f1 = spec.get("meta", {}).get("format")
        M["format_set"] = item(f1, f1 in ("which-one", "hidden-maths", "grows-odd", "why-wrong"), "meta.format is one of the four kinds of surprise")

    # ---------------- legibility
    sizes = []
    for sc in scenes:
        for e in sc.get("show", []):
            if e["type"] in ("text", "title", "pill", "equation"):
                sizes.append(e.get("size", {"text": 50, "title": 120, "pill": 60, "equation": 96}[e["type"]]) * theme.get("size", 1))
    M["smallest_text_px"] = item(round(min(sizes)) if sizes else None, not sizes or min(sizes) >= 44, ">= 44 px on a 1080 px wide frame", warn=True)
    bgc = theme["bg"]; worst = min((contrast(c, bgc), n) for n, c in theme["col"].items() if n not in ("yellow",))
    M["worst_text_contrast"] = item(round(worst[0], 2), worst[0] >= 3.0, ">= 3:1 against background (WCAG large text)", note=worst[1])
    low = [sc.get("id") for sc in scenes for e in sc.get("show", []) if "y" in e and e["y"] > CAPTION_TOP - 100]
    M["under_captions"] = item(low, not low, f"nothing centred below y={CAPTION_TOP - 100}")
    crowded = [sc.get("id") for sc in scenes if len(sc.get("show", [])) > 3]
    M["crowded_scenes"] = item(crowded, not crowded, "<= 3 elements per scene")

    # ---------------- sound
    mean_db, max_db = loudness(video)
    M["audio_mean_db"] = item(mean_db, mean_db is not None and -24 <= mean_db <= -12, "-24..-12 dB mean")
    M["audio_peak_db"] = item(max_db, max_db is not None and max_db <= -0.3, "<= -0.3 dB peak (no clipping)")
    M["voice_only"] = item(spec.get("sfx", True), spec.get("sfx") is False, '"sfx": false (no sound effects)')

    # ---------------- ending
    said_all = " ".join(l["t"].lower() for sc in scenes for l in sc["say"])
    shown_all = " ".join(str(e.get("text", "")).lower() for sc in scenes for e in sc.get("show", []))
    rl = "real life" in said_all or "real life" in shown_all
    M["no_real_life_label"] = item(not rl, not rl, "never say/show 'real life': lead in with the situation itself")
    last = scenes[-1]; has_cta = any(e["type"] == "cta" for e in last.get("show", []))
    M["ends_with_cta"] = item(has_cta, has_cta, "last scene asks for a comment")

    asks = [l["t"] for l in last["say"] if "?" in l["t"]]
    M["one_end_question"] = item(len(asks), len(asks) == 1, "exactly one question in the last scene")

    fails = [k for k, v in M.items() if v["status"] == "fail"]; warns = [k for k, v in M.items() if v["status"] == "warn"]
    res = {"id": vid, "metrics": M, "fails": fails, "warns": warns, "scene_motion": dict(zip([s.get("id") for s in scenes], per_scene_motion)),
           "scene_coverage": dict(zip([s.get("id") for s in scenes], cover))}
    json.dump(res, open(f"{qa}/metrics.json", "w"), indent=1, ensure_ascii=False)

    # ---------------- review pack for the critic (what a viewer sees + hears, nothing else)
    tw, th = 360, 640; font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 17)
    rows = []
    for si, s in enumerate(tl["scenes"]):
        ts = [s["start"] + .35, (s["start"] + s["end"]) / 2, s["end"] - .2]
        rows.append((si, ts))
    per_sheet = 4
    sheets = []
    for k in range(0, len(rows), per_sheet):
        chunk = rows[k:k + per_sheet]; sh = Image.new("RGB", (3 * tw, len(chunk) * (th + 70)), (0, 0, 0)); d = ImageDraw.Draw(sh)
        for r, (si, ts) in enumerate(chunk):
            for c, t in enumerate(ts):
                sh.paste(grab(video, t), (c * tw, r * (th + 70)))
                d.text((c * tw + 6, r * (th + 70) + th + 4), f"{scenes[si].get('id', si)} @{t:.1f}s", fill=(255, 220, 0), font=font)
            said = " ".join(l["text"] for l in tl["lines"] if l["scene"] == si)
            d.text((6, r * (th + 70) + th + 26), said[:120], fill=(255, 255, 255), font=font)
            if len(said) > 120: d.text((6, r * (th + 70) + th + 46), said[120:240], fill=(255, 255, 255), font=font)
        p = f"{qa}/review_{k // per_sheet + 1}.jpg"; sh.save(p, quality=85); sheets.append(p)
    with open(f"{qa}/transcript.md", "w") as f:
        f.write(f"# Transcript ({total:.1f} s)\n\n")
        for si, s in enumerate(tl["scenes"]):
            f.write(f"## {scenes[si].get('id', si)}  {s['start']:.1f}–{s['end']:.1f} s\n")
            for l in tl["lines"]:
                if l["scene"] == si: f.write(f"- [{l['start']:.1f}s] {l['text']}\n")
            f.write("\n")
    print(f"QA {vid}: {len(fails)} fail, {len(warns)} warn")
    for k in fails: print(f"  FAIL {k}: {M[k]['value']} (target {M[k]['target']}) {M[k]['note']}")
    for k in warns: print(f"  warn {k}: {M[k]['value']} (target {M[k]['target']}) {M[k]['note']}")
    print("review pack:", ", ".join(sheets), f"{qa}/transcript.md")


if __name__ == "__main__":
    main()
