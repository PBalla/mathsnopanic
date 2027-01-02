#!/usr/bin/env python3
"""Spec-driven Shorts engine.

    python3 engine/make_video.py specs/2026-12-09-two-coins.json out/2026-12-09-two-coins
    python3 engine/make_video.py SPEC OUT --stills   # only voice + QA frames, no full render

Writes OUT/video.mp4, OUT/contact.jpg (QA frames), OUT/meta.json, OUT/report.txt.
Spec format: see AGENT.md ("Spec reference").
"""
import json, math, os, random, re, subprocess, sys, shutil
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
KOKORO = os.environ.get("KOKORO_DIR", os.path.expanduser("~/.cache/kokoro"))
AREA_TOP, AREA_BOT, AREA_BOT_TIMER = 230, 1330, 1090
CAPTION_Y = 1520

# ------------------------------------------------------------------ fonts & colours
_FONT_DIRS = ["/usr/share/fonts/opentype/inter/", "/usr/share/fonts/truetype/inter/",
              os.path.join(os.path.dirname(__file__), "fonts") + "/"]
FONT_CACHE = os.environ.get("FONTS_DIR", os.path.expanduser("~/.cache/shorts-fonts"))
_FALLBACK = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BLK, XB, BD, SB = "black", "xbold", "bold", "semi"          # font roles; the theme maps them to files
_fc, _cmaps = {}, {}

def _inter_path(fname):
    for d in _FONT_DIRS:
        if os.path.exists(d + fname): return d + fname
    alt = {"InterDisplay-Black.otf": "900", "InterDisplay-ExtraBold.otf": "800", "Inter-Bold.otf": "700", "Inter-SemiBold.otf": "600"}.get(fname, "700")
    p = f"{FONT_CACHE}/inter/package/files/inter-latin-{alt}-normal.woff"
    return p if os.path.exists(p) else _FALLBACK

def _font_path(role):
    spec = THEME["fonts"][role]
    if spec[0] == "inter": return _inter_path(spec[1]), 1.0
    p = f"{FONT_CACHE}/{spec[1]}/package/files/{spec[1]}-{spec[2]}.woff"
    if not os.path.exists(p): print("font missing, using Inter:", p); return _inter_path(INTER[role][1]), 1.0
    return p, THEME.get("size", 1.0)

def _cmap(path):
    if path not in _cmaps:
        try:
            from fontTools.ttLib import TTFont
            _cmaps[path] = set(TTFont(path).getBestCmap())
        except Exception: _cmaps[path] = None
    return _cmaps[path]

def F(role, size):
    k = (role, size)
    if k not in _fc:
        path, mult = _font_path(role) if role in THEME["fonts"] else (_inter_path(role), 1.0)
        f = ImageFont.truetype(path, max(8, int(size * mult))); f._path = path; f._role = role; f._size = size
        _fc[k] = f
    return _fc[k]

def _ok(font, txt):
    cm = _cmap(getattr(font, "_path", ""))
    return cm is None or all(ord(c) in cm or c.isspace() for c in str(txt))

def _fb(font, txt):
    """Font that can draw txt: the themed font, or Inter at the same size if a glyph (e.g. ✓, θ) is missing."""
    if font is None or not hasattr(font, "_role") or _ok(font, txt): return font
    k = ("_fb", font._role, font._size)
    if k not in _fc: _fc[k] = ImageFont.truetype(_inter_path(INTER[font._role][1]) if font._role in INTER else _FALLBACK, font._size)
    return _fc[k]

_orig_text, _orig_len = ImageDraw.ImageDraw.text, ImageDraw.ImageDraw.textlength
def _text(self, xy, text, fill=None, font=None, *a, **kw): return _orig_text(self, xy, text, fill, _fb(font, text), *a, **kw)
def _textlength(self, text, font=None, *a, **kw): return _orig_len(self, text, _fb(font, text), *a, **kw)
ImageDraw.ImageDraw.text, ImageDraw.ImageDraw.textlength = _text, _textlength

from themes import THEMES, INTER
THEME = THEMES["neon"]; BG = CARD = CARD2 = DIM = DARK = (0, 0, 0); COL = {}; CAP = {}

def apply_theme(name):
    """Set palette, fonts and caption style for this render."""
    global THEME, BG, CARD, CARD2, DIM, DARK, COL, CAP
    if name not in THEMES: sys.exit(f"unknown theme '{name}'. Options: {', '.join(THEMES)}")
    THEME = THEMES[name]; BG, CARD, CARD2, DIM, DARK = THEME["bg"], THEME["card"], THEME["card2"], THEME["dim"], THEME["dark"]
    COL = dict(THEME["col"]); COL["dim"] = DIM; COL["bg"] = BG; CAP = THEME["cap"]
    _fc.clear(); globals().get("_tc", {}).clear()
apply_theme("neon")

def ink_on(col):
    """Readable text colour on top of an accent colour."""
    r, g, b = col[:3]; return DARK if (0.299 * r + 0.587 * g + 0.114 * b) > 150 else (255, 255, 255)
GOLD = ((236, 180, 46), (255, 226, 120), (120, 78, 0))
SILV = ((176, 186, 206), (232, 238, 250), (60, 68, 92))
def C(name, default="white"):
    v = name or default
    return tuple(v) if isinstance(v, (list, tuple)) else COL.get(v, COL["white"])

def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ease(x): x = clamp(x); return 1 - (1 - x) ** 3
def back(x):
    x = clamp(x); c = 1.7
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
def mix(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))

# ------------------------------------------------------------------ background
def make_bg():
    return THEME["draw"](THEME).convert("RGB")

# ------------------------------------------------------------------ voice
# Kokoro has no emotion control and rushes short lines, so each line gets a mood: how far the pitch swings around its middle
# (`range`), how high it sits (`lift`, semitones), a speed factor and a loudness (dB). Default mood from the punctuation.
MOODS = {"warm": dict(range=1.25, lift=0.0, pace=1.0, db=0.0), "curious": dict(range=1.45, lift=0.8, pace=0.95, db=0.0),
         "excited": dict(range=1.5, lift=1.8, pace=1.0, db=1.5), "calm": dict(range=1.1, lift=-0.7, pace=0.92, db=-1.0)}
LEAD_IN = 0.35                    # seconds of picture before the first word
MAX_WPM = 165  # every line, not only the opening one: a line that comes out faster is spoken again, slower

def mood_of(ln):
    m = ln.get("mood") or ("excited" if "!" in ln["t"] else "curious" if ln["t"].rstrip().endswith("?") else "warm")
    if m not in MOODS: sys.exit(f"unknown mood '{m}'. Options: {', '.join(MOODS)}")
    return m

def express(a, sr, m):
    """Widen the pitch movement around the line's own median and lift it (PSOLA: timing and timbre stay the same)."""
    import parselmouth
    from parselmouth.praat import call
    snd = parselmouth.Sound(a.astype(np.float64), sr); man = call(snd, "To Manipulation", 0.01, 90, 500)
    tier = call(man, "Extract pitch tier"); n = call(tier, "Get number of points")
    if n >= 3:
        pts = [(call(tier, "Get time from index", i), call(tier, "Get value at index", i)) for i in range(1, n + 1)]
        med = float(np.median([f for _, f in pts])); call(tier, "Remove points between", 0, snd.duration)
        for tt, f in pts:
            st = np.clip(12 * np.log2(f / med) * m["range"], -9, 11) + m["lift"]
            call(tier, "Add point", tt, float(np.clip(med * 2 ** (st / 12), 95, 480)))
        call([man, tier], "Replace pitch tier"); a = call(man, "Get resynthesis (overlap-add)").values[0]
    return (a * 10 ** (m["db"] / 20)).astype(np.float32)

def synth(spec, out):
    from kokoro_onnx import Kokoro
    import soundfile as sf
    k = Kokoro(f"{KOKORO}/kokoro-q8.onnx", f"{KOKORO}/voices.npz")
    voice, speed = spec.get("voice", "af_heart"), spec.get("speed", 0.95)
    SR = 24000; chunks = [np.zeros(int(LEAD_IN * SR), np.float32)]; t = len(chunks[0]) / SR; lines = []; scenes = []
    def say(txt, sp):
        a, _ = k.create(txt, voice=voice, speed=sp, lang="en-us")
        nz = np.where(np.abs(a) > 0.01)[0]
        return a[max(0, nz[0] - 500): nz[-1] + 1000]
    for si, sc in enumerate(spec["scenes"]):
        st = t if si else 0.0
        for li, ln in enumerate(sc["say"]):
            mood = mood_of(ln); m = MOODS[mood]; cap, low = MAX_WPM, 0.70   # below `low` it starts to drag
            sp = ln.get("speed", speed) * m["pace"]; a = say(ln["t"], sp); nw = len(ln["t"].split())
            for _ in range(3):
                wpm = nw / (len(a) / SR) * 60
                if wpm <= cap * 1.02 or sp <= low: break
                sp = max(low, sp * cap / wpm); a = say(ln["t"], sp)
            a = express(a, SR, m)
            d = len(a) / SR
            lines.append({"scene": si, "idx": li, "text": ln["t"], "start": t, "end": t + d, "mood": mood, "speed": round(sp, 2), "wpm": round(nw / d * 60)})
            chunks.append(a); t += d
            gap = ln.get("pause", 0.5 if li < len(sc["say"]) - 1 else 0.9)
            chunks.append(np.zeros(int(gap * SR), np.float32)); t += gap
        # frame-align scene boundaries so video and audio never drift
        t_al = round(t * FPS) / FPS
        if t_al > t: chunks.append(np.zeros(int((t_al - t) * SR), np.float32))
        t = max(t, t_al)
        scenes.append({"start": st, "end": t})
    audio = np.concatenate(chunks); audio = audio / np.abs(audio).max() * 0.89
    sf.write(f"{out}/voice.wav", audio, SR)
    tl = {"lines": lines, "scenes": scenes, "total": t}
    json.dump(tl, open(f"{out}/timeline.json", "w"), indent=1)
    return tl

def line_words(l):
    ws = l["text"].split()
    wt = [len(x) + 1.5 + (3 if x[-1] == "," else 0) + (5 if x[-1] in ".?!" else 0) for x in ws]
    tot = sum(wt); t = l["start"]; d = l["end"] - l["start"]; out = []
    for x, v in zip(ws, wt):
        dt = d * v / tot; out.append((t, t + dt, x)); t += dt
    return out

def norm(w): return re.sub(r"[^a-z0-9'%-]", "", w.lower())

# ------------------------------------------------------------------ anchors
_ANCH = re.compile(r"^(.*?)([+-]\d+(?:\.\d+)?)?$")
def resolve(a, si, tl, default=None):
    """'w:word' | 'w:word#2' | 'l:1' | 'end' | 'start' | number(seconds into scene), each with optional +/-offset."""
    sc = tl["scenes"][si]
    if a is None: return default if default is not None else sc["start"]
    if isinstance(a, (int, float)): return sc["start"] + a
    m = _ANCH.match(str(a).strip()); base, off = m.group(1), float(m.group(2) or 0)
    lines = [l for l in tl["lines"] if l["scene"] == si]
    if base in ("", "start"): t = sc["start"]
    elif base == "end": t = lines[-1]["end"] if lines else sc["start"]
    elif base.startswith("l:"): t = lines[int(base[2:])]["start"]
    elif base.startswith("w:"):
        word, nth = (base[2:].split("#") + ["1"])[:2]
        hits = [s for l in lines for s, e, w in line_words(l) if norm(w) == norm(word)]
        if len(hits) < int(nth): raise ValueError(f"scene {si}: word anchor '{word}' not found in its lines")
        t = hits[int(nth) - 1]
    else: t = sc["start"] + float(base)
    return t + off

# ------------------------------------------------------------------ drawing helpers
def ctext(d, xy, txt, font, fill, anchor="mm", stroke=0):
    d.text(xy, txt, font=font, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=CAP["stroke"])

def wrap(txt, font, maxw):
    d = ImageDraw.Draw(Image.new("RGB", (1, 1))); words, lines, cur = txt.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def paste(im, tile, cx, cy, s=1.0, ang=0.0, alpha=1.0):
    if s <= 0.01 or alpha <= 0.01: return
    t = tile
    if abs(s - 1) > 1e-3: t = t.resize((max(1, int(t.width * s)), max(1, int(t.height * s))), Image.BICUBIC)
    if abs(ang) > 0.1: t = t.rotate(ang, expand=True, resample=Image.BICUBIC)
    if alpha < 0.999:
        t = t.copy(); t.putalpha(t.split()[3].point(lambda v: int(v * alpha)))
    im.paste(t, (int(cx - t.width / 2), int(cy - t.height / 2)), t)

_tc = {}
def coin_tile(face, r, metal):
    k = ("c", face, r, metal)
    if k in _tc: return _tc[k]
    base, rim, ink = metal; S = r * 2 + 40; c = S / 2
    t = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    d.ellipse([c - r, c - r + r * .08, c + r, c + r + r * .08], fill=(0, 0, 0, 90))
    d.ellipse([c - r, c - r, c + r, c + r], fill=rim + (255,))
    d.ellipse([c - r * .86, c - r * .86, c + r * .86, c + r * .86], fill=base + (255,))
    d.ellipse([c - r * .74, c - r * .74, c + r * .74, c + r * .74], outline=rim + (255,), width=max(2, int(r * .04)))
    if face: d.text((c, c + r * .04), face, font=F(BLK, int(r * .95)), fill=ink + (255,), anchor="mm")
    _tc[k] = t; return t

def coin(im, cx, cy, r, metal, face, spin=None):
    if spin is None: paste(im, coin_tile(face, int(r), metal), cx, cy); return
    w = abs(math.cos(spin)); shown = face if math.cos(spin) > 0 else ("T" if face == "H" else "H")
    t = coin_tile(shown if w > .3 else None, int(r), metal)
    t = t.resize((max(2, int(t.width * max(w, .06))), t.height), Image.BICUBIC)
    im.paste(t, (int(cx - t.width / 2), int(cy - t.height / 2)), t)

PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
        5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
def die_tile(face, size, body=(248, 248, 255), pip=(20, 16, 40)):
    k = ("d", face, size, body)
    if k in _tc: return _tc[k]
    pad = 20; S = size + pad * 2
    t = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    d.rounded_rectangle([pad, pad + size * .06, pad + size, pad + size * 1.06], int(size * .2), fill=(0, 0, 0, 90))
    d.rounded_rectangle([pad, pad, pad + size, pad + size], int(size * .2), fill=body + (255,), outline=DIM + (255,), width=max(2, size // 40))
    r = size * .09; c = pad + size / 2; o = size * .26
    for px, py in PIPS[int(face)]:
        d.ellipse([c + px * o - r, c + py * o - r, c + px * o + r, c + py * o + r], fill=pip + (255,))
    _tc[k] = t; return t

def pill_tile(txt, col, fg=None, size=60):
    fg = fg or ink_on(col)
    f = F(BLK, size); d0 = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    w = int(d0.textlength(txt, font=f)) + 100; h = size + 56
    t = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    d.rounded_rectangle([0, 0, w, h], h // 2, fill=col + (255,))
    d.text((w / 2, h / 2 + 3), txt, font=f, fill=fg, anchor="mm")
    return t

def icon(im, spec, cx, cy, size, col_i):
    if size < 6: return
    kind, _, val = spec.partition(":")
    if kind == "coin": paste(im, coin_tile(val, int(size / 2), GOLD if col_i % 2 == 0 else SILV), cx, cy)
    elif kind == "die": paste(im, die_tile(int(val), int(size)), cx, cy)
    else: ctext(ImageDraw.Draw(im), (cx, cy), val or kind, F(BLK, int(size * .7)), COL["white"])

# equation tokens: "a/b" -> stacked fraction, "x^2" -> superscript
def eq_width(d, tok, f, fs):
    if re.fullmatch(r"-?\d+/\d+", tok):
        n, m = tok.split("/"); return max(d.textlength(n, font=fs), d.textlength(m, font=fs)) + 16
    if "^" in tok:
        b, e = tok.rsplit("^", 1); return d.textlength(b, font=f) + d.textlength(e, font=fs) * .8 + 4
    return d.textlength(tok, font=f)
def draw_eq(d, text, cx, cy, size, col, cols=None):
    f = F(BLK, size); fs = F(BLK, int(size * .62)); fe = F(BLK, int(size * .5))
    toks = text.split(); sp = d.textlength(" ", font=f) * .9
    ws = [eq_width(d, t, f, fs) for t in toks]; x = cx - (sum(ws) + sp * (len(toks) - 1)) / 2
    for i_, (t, w) in enumerate(zip(toks, ws)):
        if cols and i_ < len(cols): col = C(cols[i_])
        if re.fullmatch(r"-?\d+/\d+", t):
            n, m = t.split("/"); mx = x + w / 2
            ctext(d, (mx, cy - size * .38), n, fs, col); ctext(d, (mx, cy + size * .42), m, fs, col)
            d.line([(x + 4, cy + 2), (x + w - 4, cy + 2)], fill=col, width=max(4, size // 14))
        elif "^" in t:
            b, e = t.rsplit("^", 1); bw = d.textlength(b, font=f)
            d.text((x, cy), b, font=f, fill=col, anchor="lm"); d.text((x + bw + 2, cy - size * .38), e, font=fe, fill=col, anchor="lm")
        else: d.text((x, cy), t, font=f, fill=col, anchor="lm")
        x += w + sp

# ------------------------------------------------------------------ elements
def has_frac(t): return any(re.fullmatch(r"-?\d+/\d+", x) for x in t.split())

def height(e):
    t = e["type"]
    if t == "title": return len(wrap(e["text"], F(BLK, e.get("size", 120)), 940)) * e.get("size", 120) * 1.12
    if t == "text": return len(wrap(e["text"], F(XB, e.get("size", 50)), 900)) * e.get("size", 50) * 1.3
    if t == "pill": return e.get("size", 60) + 56
    if t == "coins": return e.get("size", 300) + (60 if e.get("labels") else 0) + 20
    if t == "dice": return math.ceil(len(e["faces"]) / 3) * (e.get("size", 170) + 40)
    if t == "rows": return len(e["items"]) * 150 + (60 if e.get("headers") else 0)
    if t == "grid": return math.ceil(e.get("n", 100) / e.get("cols", 10)) * e.get("cell", 75) + (190 if e.get("counter", True) else 20)
    if t == "bignum": return e.get("size", 220) * 1.1 + (60 if e.get("label") else 0)
    if t == "bar": return 230
    if t == "equation": return e.get("size", 96) * (2.0 if has_frac(e["text"]) else 1.25) + (80 if e.get("caption") else 0)
    if t == "steps": return len(e["items"]) * 250
    if t == "triangle": return 560
    if t == "ladder": return 600
    if t == "wordfrac": return e.get("size", 84) * 2.2 + 90   # Remotion only
    if t in ("ramp", "crane"): return 740 if t == "ramp" else 780   # Remotion only
    if t == "coaster": return 365 + e.get("up", 9) * 70 if e.get("mini") else 880   # Remotion only
    if t == "safeladder": return 760   # Remotion only
    if t == "roadhill": return 600 if e.get("flat") else 780   # Remotion only
    if t == "outline": return 740   # drawn by the Remotion renderer only
    if t in ("pizza", "clock"): return e.get("size", 620) + 80   # these four: Remotion only
    if t == "chocolate": return min(760 / e.get("cols", 4), 480 / e.get("rows", 3)) * e.get("rows", 3) + 80
    if t == "simplify": return 640
    if t == "notes": return 720
    if t == "growth": return 780 if e.get("icon") else 640
    if t == "graph": return 640
    if t == "hill": return 690                     # hill, crowd: Remotion only
    if t == "crowd": return 560
    if t == "lineup": return 640                   # Remotion only
    if t == "price": return 760 if e.get("coins") else 640 if e.get("trail") else 440   # Remotion only
    if t == "glasses": return 760   # set "y" = where the glasses stand
    if t == "taxi": return 420
    if t == "share": return 520
    if t == "savings": return 520
    if t == "numberline": return 230
    if t == "spinner": return e.get("size", 520) + 70
    if t == "bag": return 560
    if t == "choice": return 400
    if t == "icon": return e.get("size", 300) + 80
    if t == "cta": return 200
    if t == "spacer": return e.get("h", 40)
    raise ValueError("unknown element type " + t)

def draw_el(im, e, T, cy, k):
    """Draw element centred at cy on a full-frame RGBA layer. k = entry progress (0..1) already applied by caller for alpha/scale."""
    d = ImageDraw.Draw(im); t = e["type"]; at = e["_at"]; tt = T - at; A = e["_t"]
    if t == "title":
        sz = e.get("size", 120); ls = wrap(e["text"], F(BLK, sz), 940); y0 = cy - (len(ls) - 1) * sz * .56
        for i, l in enumerate(ls): ctext(d, (W / 2, y0 + i * sz * 1.12), l, F(BLK, sz), C(e.get("color")))
    elif t == "text":
        sz = e.get("size", 50); ls = wrap(e["text"], F(XB, sz), 900); y0 = cy - (len(ls) - 1) * sz * .65
        for i, l in enumerate(ls): ctext(d, (W / 2, y0 + i * sz * 1.3), l, F(XB, sz), C(e.get("color"), "muted"))
    elif t == "pill":
        col = C(e.get("color"), "lime"); fg = ink_on(col)
        paste(im, pill_tile(e["text"], col, fg, e.get("size", 60)), W / 2, cy, 1, e.get("tilt", -3))
    elif t == "coins":
        faces = e["faces"]; n = len(faces); r = e.get("size", 300) / 2 if n == 1 else min(e.get("size", 300) / 2, 400 / n)
        land = A.get("land"); gap = 900 / n
        for i, f in enumerate(faces):
            x = W / 2 + (i - (n - 1) / 2) * gap; y = cy - (30 if e.get("labels") else 0)
            spin = None
            if e.get("spin") and (land is None or T < land): spin = T * (7.5 + i * .6) + i * 1.1
            coin(im, x, y, r, GOLD if i % 2 == 0 else SILV, f, spin)
            if e.get("labels"): ctext(d, (x, y + r + 45), e["labels"][i], F(BD, 36), COL["muted"])
    elif t == "dice":
        sz = e.get("size", 170); faces = e["faces"]
        for i, f in enumerate(faces):
            row, col = divmod(i, 3); nrow = min(3, len(faces) - row * 3)
            x = W / 2 + (col - (nrow - 1) / 2) * (sz + 90); y = cy - (math.ceil(len(faces) / 3) - 1) * (sz + 40) / 2 + row * (sz + 40)
            land = 0.6 + 0.3 * i
            if e.get("roll", True) and tt < land:
                kk = clamp(tt / land); face = 1 + (int(T * 22) + i * 3) % 6
                paste(im, die_tile(face, sz), x, y - 140 * (1 - kk) ** 2, .8 + .2 * kk, (1 - kk) * 260 + i * 17)
            else: paste(im, die_tile(f, sz), x, y)
    elif t == "rows":
        items = e["items"]; y0 = cy - height(e) / 2 + (60 if e.get("headers") else 0)
        reveal = A.get("reveal") or [at] * len(items); hl_t = A.get("highlight_at"); hl = set(e.get("highlight", []))
        on = hl_t is not None and T >= hl_t; ncol = max(len(it.get("icons", [])) for it in items)
        if e.get("headers"):
            for j, h in enumerate(e["headers"]): ctext(d, (320 + j * 170, y0 - 40), h, F(BD, 34), COL["muted"])
        for i, it in enumerate(items):
            y = y0 + i * 150; kk = back((T - reveal[i] + .05) / .3)
            if kk <= 0:
                d.rounded_rectangle([140, y, 940, y + 126], 30, outline=CARD2, width=3); continue
            lit = on and i in hl; dim = on and e.get("dim_others", True) and not lit
            d.rounded_rectangle([140, y, 940, y + 126], 30, fill=mix(CARD, COL["lime"], .22) if lit else CARD, outline=COL["lime"] if lit else CARD2, width=5 if lit else 3)
            ctext(d, (200, y + 63), str(i + 1), F(BLK, 42), COL["muted"])
            for j, ic in enumerate(it.get("icons", [])): icon(im, ic, 320 + j * 170, y + 63, 108 * kk, j)
            lx = 320 + ncol * 170 - 60 if ncol else 260
            ctext(d, (lx, y + 63), it.get("label", ""), F(XB, 46), COL["lime"] if lit else (COL["muted"] if dim else COL["white"]), anchor="lm")
            if dim: d.rounded_rectangle([140, y, 940, y + 126], 30, fill=None, outline=DIM, width=3)
    elif t == "grid":
        n, cols, cell = e.get("n", 100), e.get("cols", 10), e.get("cell", 75); on = e.get("on", 0)
        order = list(range(n)); random.Random(e.get("seed", 7)).shuffle(order); onset = set(order[:on])
        p = clamp((T - A.get("fill_at", at)) / e.get("fill_dur", 1.5)); done = int(p * n); got = 0
        rows = math.ceil(n / cols); gx = W / 2 - cols * cell / 2; gy = cy - height(e) / 2
        for i in range(n):
            r, c = divmod(i, cols); x, y = gx + c * cell + 6, gy + r * cell
            if i < done:
                hit = i in onset; got += hit
                d.rounded_rectangle([x, y, x + cell - 12, y + cell - 12], 14, fill=C(e.get("color"), "lime") if hit else DIM)
            else: d.rounded_rectangle([x, y, x + cell - 12, y + cell - 12], 14, outline=CARD2, width=3)
        if e.get("counter", True):
            ctext(d, (W / 2 - 20, gy + rows * cell + 90), str(got), F(BLK, 130), C(e.get("color"), "lime"), anchor="rm")
            ctext(d, (W / 2 + 10, gy + rows * cell + 90), e.get("label", ""), F(XB, 46), COL["white"], anchor="lm")
    elif t == "bignum":
        sz = e.get("size", 220); v0, v1 = e.get("from", 0), e["to"]
        v = v0 + (v1 - v0) * ease(tt / e.get("count_dur", 1.2)); dec = e.get("decimals", 0)
        num = f"{v:,.{dec}f}" if e.get("commas") else f"{v:.{dec}f}"
        ctext(d, (W / 2, cy - (30 if e.get("label") else 0)), f"{e.get('prefix', '')}{num}{e.get('suffix', '')}", F(BLK, sz), C(e.get("color"), "lime"))
        if e.get("label"): ctext(d, (W / 2, cy + sz * .55), e["label"], F(XB, 46), COL["muted"])
    elif t == "bar":
        parts = e["parts"]; tot = sum(p["v"] for p in parts); x0, x1, y = 120, 960, cy - 60
        g = ease((T - A.get("grow_at", at)) / 0.9); x = x0
        d.rounded_rectangle([x0, y, x1, y + 120], 30, fill=CARD2)
        for p in parts:
            w = (x1 - x0) * p["v"] / tot * g
            if w > 20:
                d.rounded_rectangle([x, y, x + w, y + 120], 30, fill=C(p.get("color"), "lime"))
                ctext(d, (x + w / 2, y + 60), p.get("text", f"{p['v']}%"), F(BLK, 52), ink_on(C(p.get("color"), "lime")))
            if p.get("label") and g > .9: ctext(d, (x + w / 2, y + 160), p["label"], F(SB, 34), COL["muted"])
            x += w
    elif t == "equation":
        hl = A.get("highlight_at"); col = C(e.get("color"))
        if hl is not None: col = mix(col, C(e.get("highlight_color"), "lime"), clamp((T - hl) / .3))
        draw_eq(d, e["text"], W / 2, cy, e.get("size", 96), col, e.get("colors"))
    elif t == "steps":
        y0 = cy - height(e) / 2
        for i, it in enumerate(e["items"]):
            kk = back((T - A["steps"][i] + .1) / .35)
            if kk <= 0: continue
            tile = Image.new("RGBA", (820, 220), (0, 0, 0, 0)); td = ImageDraw.Draw(tile); ac = C(it.get("color"), ["cyan", "lime", "yellow", "pink"][i % 4])
            td.rounded_rectangle([0, 0, 820, 220], 40, fill=CARD + (255,), outline=ac + (255,), width=5)
            td.ellipse([40, 50, 160, 170], fill=ac + (255,)); td.text((100, 112), str(i + 1), font=F(BLK, 70), fill=ink_on(ac), anchor="mm")
            td.text((200, 85 if it.get("small") else 110), it["big"], font=F(BLK, 80), fill=COL["white"], anchor="lm")
            if it.get("small"): td.text((202, 160), it["small"], font=F(SB, 40), fill=COL["muted"], anchor="lm")
            paste(im, tile, W / 2, y0 + i * 250 + 110, kk)
    elif t == "ladder":
        # real-world right triangle: wall/building on the left, ladder leaning on it, ground below.
        # keys: wall "wall"|"building", ratio (height/length, default 0.6), len, height, angle labels,
        #       highlight ["len","height"], highlight_at, grow_at (ladder swings up from the ground), person true
        r = float(e.get("ratio", 0.6)); th = math.asin(clamp(r, .05, .98))
        gy = cy + 270; wx = 330; Lp = min(820, 520 / r)                    # ground y, wall face x, ladder length px
        hl = A.get("highlight_at"); on = hl is not None and T >= hl; hs = set(e.get("highlight", []))
        top = gy - Lp * math.sin(th); bld = e.get("wall", "wall") == "building"
        wl = 110 if bld else 170; wtop = (cy - 300) if bld else max(cy - 300, top - 60)
        d.rectangle([wl, wtop, wx, gy], fill=CARD, outline=COL["white"], width=6)
        if bld:                                                            # windows
            for yy in range(int(wtop) + 40, int(gy) - 70, 95):
                for xx in (wl + 30, wl + 125):
                    d.rectangle([xx, yy, xx + 60, yy + 55], fill=mix(CARD, COL["yellow"], .55), outline=CARD2, width=3)
            d.rectangle([wl + 70, gy - 90, wl + 150, gy], fill=CARD2)
        else:                                                              # bricks
            for i, yy in enumerate(range(int(gy) - 40, int(wtop), -40)):
                d.line([(wl, yy), (wx, yy)], fill=CARD2, width=3)
                for xx in range(wl + (0 if i % 2 else 40), wx, 80): d.line([(xx, yy), (xx, yy + 40)], fill=CARD2, width=3)
            d.rectangle([wl, wtop, wx, gy], outline=COL["white"], width=6)
        d.line([(60, gy), (1020, gy)], fill=COL["muted"], width=6)
        for xx in range(80, 1020, 46): d.line([(xx, gy + 6), (xx - 22, gy + 30)], fill=COL["dim"], width=3)
        g = A.get("grow_at"); ph = th * (ease((T - g) / 1.1) if g is not None else 1)
        fx = wx + Lp * math.cos(th); tx, ty = fx - Lp * math.cos(ph), gy - Lp * math.sin(ph)
        lit = on and "len" in hs; lc = COL["lime"] if lit else COL["yellow"]
        ux, uy = (tx - fx) / Lp, (ty - gy) / Lp; nx, ny = -uy * 24, ux * 24
        for sgn in (1, -1): d.line([(fx + sgn * nx, gy + sgn * ny), (tx + sgn * nx, ty + sgn * ny)], fill=lc, width=12 if lit else 9)
        for k in range(1, int(Lp / 62)):
            px_, py_ = fx + ux * k * 62, gy + uy * k * 62
            d.line([(px_ + nx, py_ + ny), (px_ - nx, py_ - ny)], fill=lc, width=6)
        if e.get("angle") and ph > .05:
            d.arc([fx - 130, gy - 130, fx + 130, gy + 130], 180, 180 + math.degrees(ph), fill=COL["cyan"], width=6)
            ctext(d, (fx - 185, gy - 42), e["angle"], F(BLK, 54), COL["cyan"])
        done = ph >= th - 1e-3
        if e.get("len") and done:
            ctext(d, ((fx + tx) / 2 + 95, (gy + ty) / 2 - 40), e["len"], F(BLK, 64), lc, stroke=6)
        if e.get("height") and done:
            lit = on and "height" in hs; hc = COL["lime"] if lit else COL["pink"]; ax = wx + 45
            d.line([(ax, top + 8), (ax, gy - 8)], fill=hc, width=8 if lit else 6)
            d.polygon([(ax - 18, top + 30), (ax + 18, top + 30), (ax, top + 4)], fill=hc)
            d.polygon([(ax - 18, gy - 30), (ax + 18, gy - 30), (ax, gy - 4)], fill=hc)
            ctext(d, (ax + 30, (top + gy) / 2), e["height"], F(BLK, 64), hc, anchor="lm", stroke=6)
        if e.get("person") and done:                                       # stick figure halfway up
            k = .55; px_, py_ = fx + ux * Lp * k, gy + uy * Lp * k; pc = COL["white"]
            hx, hy = px_ + 40, py_ - 150
            d.ellipse([hx - 26, hy - 26, hx + 26, hy + 26], outline=pc, width=6)
            d.line([(hx, hy + 26), (px_ + 25, py_ - 40)], fill=pc, width=7)
            d.line([(px_ + 25, py_ - 40), (px_ - 10, py_ + 5)], fill=pc, width=7)
            d.line([(px_ + 25, py_ - 40), (px_ + 40, py_ + 8)], fill=pc, width=7)
            d.line([(hx, hy + 60), (hx - 40, hy + 85)], fill=pc, width=7)
    elif t == "triangle":
        # right angle at bottom-left (B), angle θ at bottom-right (A)
        Bx, By = 230, cy + 210; Ax, Ay = 850, cy + 210; Cx, Cy = 230, cy - 230
        hl = A.get("highlight_at"); on = hl is not None and T >= hl; hs = set(e.get("highlight", []))
        def side(p, q, name, lab, off):
            lit = on and name in hs; col = COL["lime"] if lit else COL["white"]
            d.line([p, q], fill=col, width=14 if lit else 8)
            if lab: ctext(d, ((p[0] + q[0]) / 2 + off[0], (p[1] + q[1]) / 2 + off[1]), lab, F(BLK, 64), col, stroke=6)
        side((Bx, By), (Ax, Ay), "adj", e.get("adj"), (0, 60)); side((Bx, By), (Cx, Cy), "opp", e.get("opp"), (-70, 0))
        side((Cx, Cy), (Ax, Ay), "hyp", e.get("hyp"), (60, -40))
        d.rectangle([Bx, By - 50, Bx + 50, By], outline=COL["muted"], width=5)
        if e.get("angle"):
            a2 = math.degrees(math.atan2(Cy - Ay, Cx - Ax)) % 360
            d.arc([Ax - 120, Ay - 120, Ax + 120, Ay + 120], 180, a2, fill=COL["yellow"], width=6)
            ctext(d, (Ax - 175, Ay - 45), e["angle"], F(BLK, 56), COL["yellow"])
    elif t == "graph":
        x0r, x1r = e.get("xrange", [-3, 3]); y0r, y1r = e.get("yrange", [-1, 9]); L, R, Tt, B = 140, 940, cy - 290, cy + 290
        def px(x, y): return (L + (x - x0r) / (x1r - x0r) * (R - L), B - (y - y0r) / (y1r - y0r) * (B - Tt))
        d.rounded_rectangle([L - 20, Tt - 20, R + 20, B + 20], 30, fill=CARD)
        if y0r < 0 < y1r: d.line([px(x0r, 0), px(x1r, 0)], fill=COL["muted"], width=4)
        if x0r < 0 < x1r: d.line([px(0, y0r), px(0, y1r)], fill=COL["muted"], width=4)
        env = {k: getattr(math, k) for k in ("sin", "cos", "tan", "sqrt", "log", "log10", "exp", "pi")}
        env.update(min=min, max=max, abs=abs, round=round)
        prog = ease((T - A.get("draw_at", at)) / e.get("draw_dur", 1.2)); pts = []
        for i in range(int(300 * prog) + 1):
            x = x0r + (x1r - x0r) * i / 300
            try: y = eval(e["fn"], {"__builtins__": {}}, dict(env, x=x))
            except Exception: continue
            if y0r - 1 <= y <= y1r + 1: pts.append(px(x, y))
        if len(pts) > 1: d.line(pts, fill=C(e.get("color"), "cyan"), width=10, joint="curve")
        for p in e.get("points", []):
            if prog >= 1: q = px(*p); d.ellipse([q[0] - 16, q[1] - 16, q[0] + 16, q[1] + 16], fill=COL["pink"])
        if e.get("ticks"):                                                  # [xstep, ystep]: number the axes
            xs, ys = e["ticks"]; fx0, fy0 = px(0, 0)
            ax_y = fy0 if y0r < 0 < y1r else B; ax_x = fx0 if x0r < 0 < x1r else L
            v = math.ceil(x0r / xs) * xs
            while v <= x1r + 1e-9:
                if abs(v) > 1e-9: q = px(v, 0); d.line([(q[0], ax_y - 10), (q[0], ax_y + 10)], fill=COL["muted"], width=4); ctext(d, (q[0], ax_y + 40), f"{v:g}", F(BD, 42), COL["muted"])
                v += xs
            v = math.ceil(y0r / ys) * ys
            while v <= y1r + 1e-9:
                if abs(v) > 1e-9: q = px(0, v); d.line([(ax_x - 10, q[1]), (ax_x + 10, q[1])], fill=COL["muted"], width=4); ctext(d, (ax_x - 22, q[1]), f"{v:g}", F(BD, 42), COL["muted"], anchor="rm")
                v += ys
            if e.get("axis_names", True):
                ctext(d, (R + 4, ax_y - 34), "x", F(BLK, 44), COL["muted"]); ctext(d, (ax_x + 34, Tt + 6), "y", F(BLK, 44), COL["muted"])
        if e.get("label"): ctext(d, (R - 10, Tt + 40), e["label"], F(BLK, 52), C(e.get("color"), "cyan"), anchor="rm") if e.get("ticks") else ctext(d, (L + 10, Tt + 40), e["label"], F(BLK, 52), C(e.get("color"), "cyan"), anchor="lm")
    elif t == "taxi":
        # real-world fare: a taxi on a road with a fare meter. keys: fare ("€3" / "€?"), km (text under the meter),
        #   meter_label ("FARE"), drive_at (car rolls in from the left), highlight_at (meter turns lime; pink if fare has "?")
        g = A.get("drive_at"); kk = ease((T - g) / 1.4) if g is not None else 1
        ry = cy + 150; carx = 330 - (1 - kk) * 420                      # road y, car centre x
        d.line([(40, ry + 62), (1040, ry + 62)], fill=COL["muted"], width=6)
        off = (T * 260 if g is not None and 0 < T - g < 1.4 else 0) % 120
        for xx in range(40 - int(off), 1040, 120): d.line([(xx, ry + 100), (xx + 60, ry + 100)], fill=COL["dim"], width=6)
        yc = COL["yellow"]; ink = COL["white"]
        d.rounded_rectangle([carx - 200, ry - 95, carx + 200, ry + 15], 34, fill=yc, outline=ink, width=6)
        d.polygon([(carx - 120, ry - 95), (carx - 75, ry - 175), (carx + 85, ry - 175), (carx + 135, ry - 95)], fill=yc, outline=ink)
        d.line([(carx - 120, ry - 95), (carx - 75, ry - 175), (carx + 85, ry - 175), (carx + 135, ry - 95)], fill=ink, width=6)
        d.polygon([(carx - 106, ry - 103), (carx - 70, ry - 165), (carx - 8, ry - 165), (carx - 8, ry - 103)], fill=CARD2, outline=ink)
        d.polygon([(carx + 8, ry - 103), (carx + 8, ry - 165), (carx + 80, ry - 165), (carx + 120, ry - 103)], fill=CARD2, outline=ink)
        d.rounded_rectangle([carx - 55, ry - 222, carx + 65, ry - 177], 10, fill=CARD, outline=ink, width=4)
        ctext(d, (carx + 5, ry - 199), "TAXI", F(BLK, 34), ink)
        d.rectangle([carx - 200, ry - 55, carx + 200, ry - 38], fill=ink)
        for wx_ in (carx - 115, carx + 115):
            d.ellipse([wx_ - 50, ry - 35, wx_ + 50, ry + 65], fill=ink); d.ellipse([wx_ - 20, ry - 5, wx_ + 20, ry + 35], fill=CARD2)
        mx0, mx1, my0, my1 = 620, 1000, cy - 200, cy - 10
        hl = A.get("highlight_at"); on = hl is not None and T >= hl; q = "?" in str(e.get("fare", ""))
        mc = COL["pink"] if q else (COL["lime"] if on else COL["white"])
        d.rounded_rectangle([mx0, my0, mx1, my1], 30, fill=CARD, outline=mc, width=8 if on or q else 5)
        ctext(d, ((mx0 + mx1) / 2, my0 + 38), e.get("meter_label", "FARE"), F(BD, 34), COL["muted"])
        ctext(d, ((mx0 + mx1) / 2, my0 + 118), str(e.get("fare", "")), F(BLK, 96), mc)
        if e.get("km"): ctext(d, ((mx0 + mx1) / 2, my1 + 50), e["km"], F(BLK, 52), COL["cyan"])
    elif t == "share":
        # real-world sharing: items (sweets or € coins) dealt into named bags, round-robin by ratio parts.
        # keys: counts [4, 8], parts [1, 2] (deal order; default equal), names ["Sam", "Ali"], item "sweet"|"coin",
        #   deal_at (dealing starts), deal_dur 1.6, totals (text under each bag; default the count; "?" turns pink and
        #   hides that bag's items), highlight_at (bags turn lime)
        counts = e["counts"]; k = len(counts); parts = e.get("parts", [1] * k); names = e.get("names", [""] * k)
        totals = e.get("totals", [str(c) for c in counts]); item = e.get("item", "sweet")
        order, left = [], list(counts)
        while any(left):
            for i in range(k):
                for _ in range(parts[i]):
                    if left[i] > 0: order.append(i); left[i] -= 1
        g = A.get("deal_at"); dur = e.get("deal_dur", 1.6); N = max(1, len(order))
        hl = A.get("highlight_at"); on = hl is not None and T >= hl
        bw = min(440, 900 / k - 40); top, bot = cy - 170, cy + 150; seen = [0] * k
        pal = [COL["pink"], COL["yellow"], COL["cyan"], COL["lime"]]
        for i in range(k):
            bx = W / 2 + (i - (k - 1) / 2) * (bw + 50); q = "?" in str(totals[i])
            bc = COL["pink"] if q else (COL["lime"] if on else COL["white"])
            ctext(d, (bx, top - 50), names[i], F(BLK, 56), COL["white"])
            d.rounded_rectangle([bx - bw / 2, top, bx + bw / 2, bot], 40, fill=CARD, outline=bc, width=8 if on or q else 5)
            d.line([(bx - bw / 2 + 30, top + 26), (bx + bw / 2 - 30, top + 26)], fill=CARD2, width=6)
            if q: ctext(d, (bx, (top + bot) / 2), "?", F(BLK, 170), COL["pink"])
            ctext(d, (bx, bot + 62), str(totals[i]), F(BLK, 76), bc)
        for j, i in enumerate(order):
            if "?" in str(totals[i]): continue
            tj = g + dur * j / N if g is not None else at; kk = back((T - tj) / .25)
            n_i = seen[i]; seen[i] += 1
            if kk <= 0: continue
            cols = 4 if counts[i] > 6 else 3; r_, c_ = divmod(n_i, cols); rows_ = math.ceil(counts[i] / cols)
            bx = W / 2 + (i - (k - 1) / 2) * (bw + 50); sp = min(90, (bw - 40) / cols)
            x = bx + (c_ - (cols - 1) / 2) * sp; y = (top + bot) / 2 + 14 + (r_ - (rows_ - 1) / 2) * 76
            rr = 24 * kk
            if item == "coin": paste(im, coin_tile("€", 32, GOLD), x, y, kk)
            else:
                cl = pal[(n_i + i) % 4]
                d.polygon([(x - rr, y), (x - rr * 1.7, y - rr * .6), (x - rr * 1.7, y + rr * .6)], fill=cl)
                d.polygon([(x + rr, y), (x + rr * 1.7, y - rr * .6), (x + rr * 1.7, y + rr * .6)], fill=cl)
                d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=cl, outline=COL["white"], width=3)
    elif t == "savings":
        # real-world money over time: a piggy bank (savings) or a bike (loan) on the left, one coin per year on the right.
        # keys: kind "piggy"|"bike", start (text on the piggy / price tag on the bike), years ["+€10", ...] (label per
        #   year; "?" turns that year pink and hides its coin), label (small text above, e.g. "SAVINGS"), total (text
        #   under the object; "?" turns pink), note (big pink text on the right when years is empty, e.g. "? years"), drop_at (coins drop in year by year), drop_dur 1.5, highlight_at (total lime)
        years = e.get("years", []); n = max(1, len(years)); kind = e.get("kind", "piggy")
        hl = A.get("highlight_at"); on = hl is not None and T >= hl
        ox, oy = 290, cy - 40; ink = COL["white"]
        if e.get("label"): ctext(d, (ox, cy - 235), e["label"], F(BD, 38), COL["muted"])
        if kind == "bike":
            bc = COL["cyan"]; rh, fh = (ox - 125, oy + 55), (ox + 125, oy + 55); ped = (ox - 10, oy + 55)
            seat, post = (ox - 55, oy - 55), (ox + 85, oy - 60)
            for h_ in (rh, fh):
                d.ellipse([h_[0] - 82, h_[1] - 82, h_[0] + 82, h_[1] + 82], outline=ink, width=10)
                d.ellipse([h_[0] - 8, h_[1] - 8, h_[0] + 8, h_[1] + 8], fill=ink)
            for a_, b_ in ((rh, seat), (seat, ped), (ped, rh), (seat, post), (post, ped), (post, fh)): d.line([a_, b_], fill=bc, width=12)
            d.rounded_rectangle([seat[0] - 40, seat[1] - 26, seat[0] + 34, seat[1] - 8], 9, fill=ink)
            d.line([(post[0], post[1]), (post[0] + 12, post[1] - 38)], fill=bc, width=10)
            d.line([(post[0] - 10, post[1] - 40), (post[0] + 48, post[1] - 40)], fill=ink, width=10)
            d.ellipse([ped[0] - 18, ped[1] - 18, ped[0] + 18, ped[1] + 18], outline=ink, width=6)
            if e.get("start"):                                              # price tag
                tf = F(BLK, 60); tw = d.textlength(str(e["start"]), font=tf) + 60; ty = cy - 170
                d.rounded_rectangle([ox - tw / 2, ty - 42, ox + tw / 2, ty + 42], 20, fill=CARD, outline=COL["yellow"], width=5)
                ctext(d, (ox, ty + 2), str(e["start"]), tf, COL["yellow"])
        else:
            body = mix(CARD, COL["pink"], .55); bx0, bx1, by0, by1 = ox - 165, ox + 140, oy - 115, oy + 105
            for lx in (ox - 110, ox - 40, ox + 30, ox + 90):
                d.rounded_rectangle([lx - 22, by1 - 40, lx + 22, by1 + 40], 12, fill=body, outline=ink, width=5)
            d.arc([bx0 - 55, oy - 45, bx0 + 5, oy + 15], 90, 400, fill=ink, width=6)            # tail
            d.polygon([(ox + 40, by0 + 22), (ox + 70, by0 - 48), (ox + 110, by0 + 30)], fill=body, outline=ink)
            d.ellipse([bx0, by0, bx1, by1], fill=body, outline=ink, width=6)
            d.ellipse([bx1 - 30, oy - 40, bx1 + 45, oy + 40], fill=mix(body, COL["pink"], .4), outline=ink, width=6)  # snout
            for ny_ in (oy - 14, oy + 14): d.ellipse([bx1 + 2, ny_ - 7, bx1 + 16, ny_ + 7], fill=ink)
            d.ellipse([ox + 72, oy - 62, ox + 90, oy - 44], fill=ink)                      # eye
            d.rounded_rectangle([ox - 70, by0 + 14, ox + 10, by0 + 28], 7, fill=DARK if sum(body) > 380 else ink)  # slot
            if e.get("start"): ctext(d, (ox - 25, oy + 18), str(e["start"]), F(BLK, 64), ink_on(body))
        if e.get("total") is not None:
            q = "?" in str(e["total"]); tc = COL["pink"] if q else (COL["lime"] if on else ink)
            tf = F(BLK, 84); tx_ = max(ox, d.textlength(str(e["total"]), font=tf) / 2 + 70)    # keep long totals on screen
            ctext(d, (tx_, cy + 205), str(e["total"]), tf, tc)
        x0, x1 = 560, 1030; sp = min(150, (x1 - x0) / n); fs = 40 if n <= 3 else 32; r_ = 50 if n <= 3 else 40
        g = A.get("drop_at"); dur = e.get("drop_dur", 1.5)
        if years: d.polygon([(500, cy - 20), (535, cy - 42), (535, cy + 2)], fill=COL["muted"]); d.line([(530, cy - 20), (552, cy - 20)], fill=COL["muted"], width=6)
        elif e.get("note"): ctext(d, (790, cy - 20), str(e["note"]), F(BLK, 84), COL["pink"])   # e.g. "? years"
        for j, lab in enumerate(years):
            x = x0 + sp * (j + .5); q = "?" in str(lab); lc = COL["pink"] if q else COL["lime"]
            ctext(d, (x, cy + 75), f"Year {j + 1}", F(BD, fs - 6), COL["muted"])
            d.ellipse([x - r_, cy - 20 - r_, x + r_, cy - 20 + r_], outline=CARD2, width=4)
            if q:
                ctext(d, (x, cy - 20), "?", F(BLK, int(r_ * 1.3)), COL["pink"]); ctext(d, (x, cy - 110), "?", F(BLK, fs), lc); continue
            tj = g + dur * j / n if g is not None else at; kk = ease((T - tj) / .35)
            if kk <= 0: continue
            paste(im, coin_tile("€", r_, GOLD), x, cy - 20 - 260 * (1 - kk)); ctext(d, (x, cy - 110), str(lab), F(BLK, fs), lc)
    elif t == "numberline":
        a, b = e.get("from", 0), e.get("to", 10); st = e.get("step", 1); x0, x1 = 120, 960
        d.line([(x0, cy), (x1, cy)], fill=COL["white"], width=6)
        v = a
        while v <= b + 1e-9:
            x = x0 + (v - a) / (b - a) * (x1 - x0); d.line([(x, cy - 18), (x, cy + 18)], fill=COL["white"], width=5)
            ctext(d, (x, cy + 60), f"{v:g}", F(BD, 36), COL["muted"]); v += st
        if "point" in e:
            kk = ease((T - A.get("point_at", at)) / .5); pv = a + (e["point"] - a) * kk
            x = x0 + (pv - a) / (b - a) * (x1 - x0); d.ellipse([x - 24, cy - 24, x + 24, cy + 24], fill=COL["pink"])
            if e.get("label"): ctext(d, (x, cy - 70), e["label"], F(BLK, 52), COL["pink"])
    elif t == "spinner":
        # real spinner: equal coloured sectors + an arrow that spins and lands.
        # keys: sectors [{"color","label"}] (equal parts), size 520 (diameter), spin_at (arrow spins), spin_dur 2.2,
        #   turns 3, land (sector index the arrow ends on, default 0), reveal [anchor per sector] (numbers 1..n pop in),
        #   highlight [sector idx], highlight_at (those sectors get a lime rim, the others fade)
        secs = e["sectors"]; n = len(secs); R = e.get("size", 520) / 2; cx, cyy = W / 2, cy - 20
        hl = A.get("highlight_at"); on = hl is not None and T >= hl; hs = set(e.get("highlight", []))
        d.ellipse([cx - R - 6, cyy - R + 18, cx + R + 6, cyy + R + 30], fill=mix(BG, (0, 0, 0), .18))
        d.ellipse([cx - R - 16, cyy - R - 16, cx + R + 16, cyy + R + 16], fill=COL["white"])
        step = 360 / n
        for i, sc_ in enumerate(secs):
            col = C(sc_.get("color"), "cyan")
            if on and i not in hs: col = mix(col, DIM, .4)
            d.pieslice([cx - R, cyy - R, cx + R, cyy + R], -90 + i * step, -90 + (i + 1) * step, fill=col, outline=COL["white"], width=6)
        for i in range(n):                                                  # divider lines on top
            a = math.radians(-90 + i * step); d.line([(cx, cyy), (cx + R * math.cos(a), cyy + R * math.sin(a))], fill=COL["white"], width=7)
        if on:
            for i in hs: d.arc([cx - R - 10, cyy - R - 10, cx + R + 10, cyy + R + 10], -90 + i * step, -90 + (i + 1) * step, fill=COL["lime"], width=22)
        rev = A.get("reveal")
        for i, sc_ in enumerate(secs):
            a = math.radians(-90 + (i + .5) * step); lx, ly = cx + R * .62 * math.cos(a), cyy + R * .62 * math.sin(a)
            col = C(sc_.get("color"), "cyan"); ink = ink_on(col)
            if rev and i < len(rev):
                kk = back((T - rev[i]) / .3)
                if kk > 0.05: ctext(d, (lx, ly), str(i + 1), F(BLK, max(8, int(R * .32 * kk))), ink)
            elif sc_.get("label"): ctext(d, (lx, ly), sc_["label"], F(BLK, int(R * (.17 if len(sc_["label"]) > 3 else .2))), ink)
        land = e.get("land", 0); fin = -90 + (land + e.get("land_pos", .25)) * step; g = A.get("spin_at")
        if g is not None:
            p_ = clamp((T - g) / e.get("spin_dur", 2.2)); tot = fin + 360 * e.get("turns", 3)
            ang = -90 + (tot + 90) * (1 - (1 - p_) ** 3)
        else: ang = fin
        a = math.radians(ang); L = R * .80; tx, ty = cx + L * math.cos(a), cyy + L * math.sin(a)
        nx, ny = -math.sin(a), math.cos(a); dk = DARK
        d.line([(cx - .18 * L * math.cos(a), cyy - .18 * L * math.sin(a)), (tx - 40 * math.cos(a), ty - 40 * math.sin(a))], fill=dk, width=18)
        d.polygon([(tx, ty), (tx - 62 * math.cos(a) + 30 * nx, ty - 62 * math.sin(a) + 30 * ny), (tx - 62 * math.cos(a) - 30 * nx, ty - 62 * math.sin(a) - 30 * ny)], fill=dk)
        d.ellipse([cx - 34, cyy - 34, cx + 34, cyy + 34], fill=dk); d.ellipse([cx - 14, cyy - 14, cx + 14, cyy + 14], fill=COL["white"])
    elif t == "bag":
        # real-world bag of sweets with chosen colours; one can be picked out.
        # keys: sweets ["red","cyan",...] (one colour per sweet; "?" = unknown sweet), label (above), total (text under;
        #   "?" turns it pink), fill_at (sweets drop in one by one), fill_dur 1.2, pick (index), pick_at (that sweet lifts out),
        #   highlight (colour name), highlight_at (sweets of that colour get a lime ring)
        sw = e["sweets"]; n = len(sw); bw, bh = 540, 400; top = cy - bh / 2 + 10; bot = top + bh
        hl = A.get("highlight_at"); on = hl is not None and T >= hl
        if e.get("label"): ctext(d, (W / 2, top - 90), e["label"], F(BLK, 58), COL["white"])
        body = [(W / 2 - bw / 2, top + 40), (W / 2 + bw / 2, top + 40), (W / 2 + bw / 2 - 30, bot), (W / 2 - bw / 2 + 30, bot)]
        d.polygon([(x + 10, y + 16) for x, y in body], fill=mix(BG, (0, 0, 0), .15))
        d.polygon(body, fill=mix(CARD, COL["yellow"], .25), outline=COL["white"], width=6)
        d.rectangle([W / 2 - bw / 2 - 10, top, W / 2 + bw / 2 + 10, top + 52], fill=mix(CARD, COL["yellow"], .45), outline=COL["white"], width=6)
        for zx in range(int(W / 2 - bw / 2), int(W / 2 + bw / 2), 36):
            d.polygon([(zx, top), (zx + 18, top - 16), (zx + 36, top)], fill=mix(CARD, COL["yellow"], .45))
        cols = 4 if n > 6 else (n if n <= 4 else 3); rows_ = math.ceil(n / cols); sp = 118
        fa = A.get("fill_at"); dur = e.get("fill_dur", 1.2); pk = e.get("pick"); pa = A.get("pick_at")
        for i, c in enumerate(sw):
            r_, c_ = divmod(i, cols); nrow = min(cols, n - r_ * cols)
            x = W / 2 + (c_ - (nrow - 1) / 2) * sp; y = (top + 52 + bot) / 2 + (r_ - (rows_ - 1) / 2) * 110
            kk = back((T - (fa + dur * i / max(1, n))) / .3) if fa is not None else 1
            if kk <= 0.02: continue
            if pk == i and pa is not None:
                q = ease((T - pa) / .7); y = y + (top + 5 - y) * q; x = x + (W / 2 - x) * q; kk = kk * (1 + .7 * q)
            unk = c == "?"; cl = DIM if unk else C(c)
            rr = 38 * kk
            d.polygon([(x - rr, y), (x - rr * 1.75, y - rr * .65), (x - rr * 1.75, y + rr * .65)], fill=cl)
            d.polygon([(x + rr, y), (x + rr * 1.75, y - rr * .65), (x + rr * 1.75, y + rr * .65)], fill=cl)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=cl, outline=COL["white"], width=4)
            if unk: ctext(d, (x, y + 2), "?", F(BLK, max(8, int(40 * kk))), COL["white"])
            if on and c == e.get("highlight"): d.ellipse([x - rr * 1.5, y - rr * 1.5, x + rr * 1.5, y + rr * 1.5], outline=COL["lime"], width=8)
        if e.get("total"):
            q = "?" in str(e["total"]); ctext(d, (W / 2, bot + 62), e["total"], F(BLK, 70), COL["pink"] if q else (COL["lime"] if on else COL["white"]))
    elif t == "glasses":
        # real-world ratio: drinks as countable layers (1 layer = 1 cup), all glasses the same width and scale, standing at y.
        # items [{"name","squash","water"}]; squash_at / water_at [anchor per glass]: layers drop in; mix_at: layers blend into the
        # drink's true colour (same ratio = same colour); split_at: the LAST glass pours into 2 equal glasses (again_at = the old
        # glass shrinks to the same size); highlight_at: lime rims. u = px per cup.
        S = 2; u = e.get("u", 52); its = e["items"]; gw = e.get("w", 210); OR, BL = (255, 140, 26), (96, 178, 245); rim = COL["white"]
        big = Image.new("RGBA", (W * S, 1060 * S), (0, 0, 0, 0)); g = ImageDraw.Draw(big); base = 800
        def rr(x0, y0, x1, y1, r, **kw): g.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], r * S, **kw)
        mk = ease((T - A["mix_at"]) / .9) if "mix_at" in A else 0
        sp, ag, ng = A.get("split_at"), A.get("again_at"), 2; hl = A.get("highlight_at"); on = hl is not None and T >= hl
        xs = e.get("xs", [300, 760]); xg = e.get("xg", [585, 890]); x0s = e.get("split_xs", [200])
        sk = ease((T - sp) / .5) if sp is not None else 0
        def glass(x, n, a, lim):
            if a <= 0: return
            c = (COL["lime"] if lim else rim) + (int(255 * a),); h = n * u + 34; wd = (11 if lim else 8) * S
            pts = [(x - gw / 2 - 8, base - h), (x - gw / 2 - 8, base + 8), (x + gw / 2 + 8, base + 8), (x + gw / 2 + 8, base - h)]
            g.line([(px * S, py * S) for px, py in pts], fill=c, width=wd, joint="curve")
            for px, py in pts: g.ellipse([px * S - wd / 2, py * S - wd / 2, px * S + wd / 2, py * S + wd / 2], fill=c)
        def layer(x, y, col, a=1.0):
            rr(x - gw / 2 + 2, y - u + 3, x + gw / 2 - 2, y - 3, 11, fill=col + (int(255 * a),)); rr(x - gw / 2 + 14, y - u + 10, x - gw / 2 + 26, y - 12, 6, fill=mix(col, (255, 255, 255), .5) + (int(255 * a),))
        for i, it in enumerate(its):
            sq, wa = it["squash"], it["water"]; n = sq + wa; last = i == len(its) - 1
            x = xs[i] + (x0s[i] - xs[i]) * sk if not last and i < len(x0s) else xs[i]
            mcol = mix((255, 232, 190), OR, clamp(.1 + 2.2 * sq / n)); f = [A["squash_at"][i] if "squash_at" in A else -9, A["water_at"][i] if "water_at" in A else -9]
            for j in range(n):
                o = j < sq; q = j if o else j - sq; t0 = (f[0] if o else f[1]) + q * .11
                if T < t0: continue
                dr = ease((T - t0) / .32); y = base - j * u - (1 - dr) * 130; lx = x
                if last and sp is not None:
                    k_, per = (q // (sq // ng), sq // ng) if o else (q // (wa // ng), wa // ng)
                    st0 = sp + (.07 * (q % per) + (.25 if not o else 0) if k_ == 0 else .75)       # first share pours out, the rest sinks down in the old glass
                    m = clamp((T - st0) / .6); m = m * m * (3 - 2 * m); ty = base - ((q % per) if o else sq // ng + q % per) * u
                    lx = x + (xg[k_] - x) * (m if k_ == 0 else sk); y = y + (ty - y) * m - (math.sin(math.pi * m) * 90 if k_ == 0 else 0)
                layer(lx, y, mix(OR if o else BL, mcol, mk), min(1, dr * 2))
            if last and sp is not None:
                shr = ease((T - (ag if ag is not None else sp + 1.4)) / .4); per_n = n // ng             # the old glass becomes the last small one
                glass(xg[0], per_n, sk, on); glass(x + (xg[-1] - x) * sk, n + (per_n - n) * shr, 1, on)
            else: glass(x, n, 1, on)
            nm = it.get("name", ""); lx = x + (sum(xg) / len(xg) - x) * sk if last and sp is not None else x
            g.text((lx * S, (base + 64) * S), nm, font=F(BLK, 70 * S), fill=COL["white"], anchor="mm")
            if T >= f[0]: g.text((lx * S, (base + 136) * S), f"{sq} squash", font=F(BLK, 62 * S), fill=(205, 92, 0), anchor="mm")
            if T >= f[1]: g.text((lx * S, (base + 202) * S), f"{wa} water", font=F(BLK, 62 * S), fill=C("cyan"), anchor="mm")
        big = big.resize((W, 1060), Image.LANCZOS); im.paste(big, (0, int(cy - base)), big)
    elif t == "cta":
        bob = math.sin(T * 6) * 12
        paste(im, pill_tile(e.get("text", "COMMENT YOUR ANSWER"), COL["lime"], None, 52), W / 2, cy - 30 + bob, 1, 0)
        d.polygon([(W / 2 - 36, cy + 40 + bob), (W / 2 + 36, cy + 40 + bob), (W / 2, cy + 95 + bob)], fill=COL["lime"])

# ------------------------------------------------------------------ scene prep
def prepare(spec, tl):
    report = []
    for si, sc in enumerate(spec["scenes"]):
        st, en = tl["scenes"][si]["start"], tl["scenes"][si]["end"]
        els = sc.get("show", [])
        for e in els:
            e["_at"] = resolve(e.get("at"), si, tl); e["_until"] = resolve(e["until"], si, tl) if "until" in e else en + 1
            A = {}
            for key in ("land", "highlight_at", "fill_at", "grow_at", "point_at", "draw_at", "drive_at", "deal_at", "drop_at", "spin_at", "pick_at", "hide_at", "shake_at", "tilt_at", "rise_at", "angle_at", "extend_at", "split_at", "half_at", "load_at", "run_at", "up_at", "along_at", "sign_at", "ask_at", "compare_at", "slip_at", "wobble_at", "reveal_at", "flash_at", "shuffle_at", "sort_at", "spot_at", "mid_at", "change_at",
                        "eat_at", "merge_at", "earn_at", "sweep_at", "open_at", "snap_at", "think_at", "top_at", "bottom_at", "enter_at", "settle_at", "leave_at", "keep_at", "extra_at", "old_at", "match_at", "badge_at", "pulse_at", "roll_at", "mix_at", "again_at"):
                if key in e: A[key] = resolve(e[key], si, tl)
            if "reveal" in e: A["reveal"] = [resolve(r, si, tl) for r in e["reveal"]]
            for key in ("squash_at", "water_at", "share_at", "ground_at", "labels_at", "count_at", "balls_at", "rolls_at", "zones_at", "signs_at", "flip_at", "tokens_at", "out_at"):
                if key in e: A[key] = [resolve(r, si, tl) for r in e[key]]
            if e["type"] == "steps": A["steps"] = [resolve(it.get("at"), si, tl, e["_at"]) for it in e["items"]]
            e["_t"] = A
        # layout: elements without explicit y are stacked and centred in the content area
        bot = AREA_BOT_TIMER if sc.get("timer") else AREA_BOT
        flow = [e for e in els if "y" not in e]
        hs = [height(e) for e in flow]; total = sum(hs) + 40 * max(0, len(flow) - 1)
        if total > bot - AREA_TOP: report.append(f"WARN scene '{sc.get('id', si)}': content {int(total)}px > {bot - AREA_TOP}px area (crowded/overflow)")
        y = AREA_TOP + max(0, (bot - AREA_TOP - total) / 2)
        for e, h in zip(flow, hs): e["_cy"] = y + h / 2; y += h + 40
        for e in els:
            if "y" in e: e["_cy"] = e["y"]
        if sc.get("timer"):
            lines = [l for l in tl["lines"] if l["scene"] == si]
            sc["_timer"] = (lines[-1]["end"], en)
            if en - lines[-1]["end"] < 2: report.append(f"WARN scene '{sc.get('id', si)}': timer pause < 2s")
        if not els: report.append(f"WARN scene '{sc.get('id', si)}': no visuals")
    if tl["total"] > 59.5: report.append(f"WARN total {tl['total']:.1f}s > 59.5s (Shorts sweet spot is 35-58s)")
    return report

# ------------------------------------------------------------------ captions, chrome, timer
def build_captions(tl):
    caps = []
    for l in tl["lines"]:
        g = []
        for w in line_words(l):
            g.append(w)
            if len(g) >= 3 or w[2][-1] in ".,?!": caps.append(g); g = []
        if g: caps.append(g)
    return caps

def caption(im, T, caps):
    grp = None
    for g in caps:
        if g[0][0] <= T < g[-1][1] + 0.25: grp = g
    if not grp: return
    d = ImageDraw.Draw(im); pop = back((T - grp[0][0]) / 0.16); f = F(BLK, int(68 * (0.88 + 0.12 * pop)))
    toks = [w[2].upper() for w in grp]; widths = [d.textlength(x, font=f) for x in toks]; sp = d.textlength(" ", font=f)
    lines = [list(range(len(toks)))]
    if sum(widths) + sp * (len(toks) - 1) > 820: lines = [list(range(len(toks) - 1)), [len(toks) - 1]]
    y0 = CAPTION_Y - (len(lines) - 1) * 44
    for li, idxs in enumerate(lines):
        x = W / 2 - (sum(widths[i] for i in idxs) + sp * (len(idxs) - 1)) / 2
        for i in idxs:
            s, e, _ = grp[i]
            d.text((x, y0 + li * 88), toks[i], font=f, fill=CAP["active"] if s <= T < e + .05 else CAP["fill"], anchor="lm", stroke_width=CAP["w"], stroke_fill=CAP["stroke"])
            x += widths[i] + sp

def timer(im, T, a, b, label):
    if not (a - .05 <= T < b): return
    d = ImageDraw.Draw(im); dur = b - a; rem = b - T; n = max(1, math.ceil(rem - .05)); k = ease((T - a) / .25); cx, cy, r = W / 2, 1220, 95
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=mix(BG, CARD, k), outline=mix(BG, DIM, k), width=12)
    d.arc([cx - r, cy - r, cx + r, cy + r], -90, -90 + 360 * clamp(rem / dur), fill=mix(BG, COL["yellow"], k), width=12)
    ctext(d, (cx, cy + 4), str(n), F(BLK, 100), mix(BG, COL["white"], k)); ctext(d, (cx, cy + r + 48), label, F(XB, 40), mix(BG, COL["white"], k))

# ------------------------------------------------------------------ frame + render
G = {}
def frame(si, T):
    spec, tl, bgimg, caps = G["spec"], G["tl"], G["bg"], G["caps"]
    sc = spec["scenes"][si]; st, en = tl["scenes"][si]["start"], tl["scenes"][si]["end"]
    im = bgimg.copy()
    for e in sc.get("show", []):
        if not (e["_at"] - 1e-6 <= T < e["_until"] + 0.2): continue
        anim = e.get("anim", "pop"); k = clamp((T - e["_at"]) / 0.35)
        out = clamp((e["_until"] + 0.2 - T) / 0.2) if T >= e["_until"] else 1
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); draw_el(layer, e, T, e["_cy"], k)
        s = back(k) if anim == "pop" else 1.0; a = (ease(k) if anim in ("fade", "slide") else min(1, k * 3)) * out
        dx = (1 - ease(k)) * 140 if anim == "slide" else 0
        if anim == "none": s, a = 1.0, out
        if s < 0.03 or a < 0.01: continue
        if abs(s - 1) > 1e-3:
            layer = layer.resize((int(W * s), int(H * s)), Image.BICUBIC)
            ox, oy = int(W / 2 - W * s / 2), int(e["_cy"] - e["_cy"] * s)
        else: ox, oy = 0, 0
        if a < .999: layer.putalpha(layer.split()[3].point(lambda v: int(v * a)))
        im.paste(layer, (ox + int(dx), oy), layer)
    if "_timer" in sc: timer(im, T, *sc["_timer"], sc.get("timer_label", "have a think"))
    d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 10], fill=DIM); d.rectangle([0, 0, int(W * T / tl["total"]), 10], fill=COL["lime"])
    caption(im, T, caps)
    if si > 0 and sc.get("cut") != "none":            # "cut": "none" = the picture carries on, no blink
        k = clamp((T - st) / 0.15)
        if k < 1: im = Image.blend(bgimg, im, k)
    return im

def init_worker(spec, tl):
    apply_theme(spec["theme"] if spec.get("theme") in THEMES else "neon")   # Remotion has its own theme colours: remotion/src/themes.json
    G["spec"], G["tl"], G["bg"], G["caps"] = spec, tl, make_bg(), build_captions(tl)

def render_scene(args):
    si, out = args; tl = G["tl"]; st, en = tl["scenes"][si]["start"], tl["scenes"][si]["end"]
    f0, f1 = round(st * FPS), round(en * FPS); tmp = f"{out}/scenes/s{si:02d}.tmp.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for f in range(f0, f1): p.stdin.write(frame(si, f / FPS).tobytes())
    p.stdin.close()
    if p.wait() != 0: raise RuntimeError(f"ffmpeg failed on scene {si}")
    os.replace(tmp, f"{out}/scenes/s{si:02d}.mp4"); return si

# ------------------------------------------------------------------ sound effects
def sfx_mix(spec, tl, out):
    import soundfile as sf
    SR = 48000; rng = np.random.default_rng(1)
    def env(n, a, dcy): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / dcy)
    def lp(x, k): return np.convolve(x, np.ones(k) / k, mode="same")
    def pop():
        n = int(.12 * SR); t = np.arange(n) / SR; f = 500 + 900 * np.exp(-t / .02); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, .04)
    def tick():
        n = int(.03 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * 2200 * t) * env(n, .0003, .006)
    def whoosh():
        n = int(.35 * SR); t = np.arange(n) / SR; return lp(rng.standard_normal(n), 30) * np.sin(np.pi * t / t[-1]) ** 2 * .6
    def ding():
        n = int(.9 * SR); t = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(1046.5, 1), (1568, .5), (2093, .25)])
        y = np.zeros(n); dl = int(.09 * SR); y[dl:] += sum(a * np.sin(2 * np.pi * f * t[:n - dl]) for f, a in [(1318.5, 1), (1975.5, .4)])
        return (x * env(n, .002, .25) + y * env(n, .002, .3)) / 2.2
    def clack():
        n = int(.09 * SR); t = np.arange(n) / SR; return lp(rng.standard_normal(n), 6) * env(n, .0005, .012) + .5 * np.sin(2 * np.pi * 900 * t) * env(n, .0005, .02)
    ev = []
    for si, sc in enumerate(spec["scenes"]):
        if si > 0 and sc.get("cut") != "none": ev.append((tl["scenes"][si]["start"] - .12, whoosh, .4))
        for e in sc.get("show", []):
            if e.get("ding"): ev.append((e["_at"], ding, .8))
            elif e.get("anim", "pop") == "pop" and e["type"] not in ("text", "spacer"): ev.append((e["_at"], pop, .45))
            for key in ("highlight_at",):
                if key in e["_t"]: ev.append((e["_t"][key], ding if e.get("ding_on_highlight", True) else pop, .6))
            for r in e["_t"].get("reveal", []): ev.append((r, pop, .55))
            for r in e["_t"].get("steps", []): ev.append((r, pop, .5))
            if e["type"] == "savings" and "drop_at" in e["_t"]:
                ys = e.get("years", [])
                for j, lab in enumerate(ys):
                    if "?" not in str(lab): ev.append((e["_t"]["drop_at"] + e.get("drop_dur", 1.5) * j / max(1, len(ys)) + .3, pop, .5))
            if e["type"] == "spinner" and "spin_at" in e["_t"]:
                g0, sd = e["_t"]["spin_at"], e.get("spin_dur", 2.2); tt_ = 0.0
                while tt_ < sd * .92:
                    ev.append((g0 + tt_, tick, .9)); tt_ += 0.045 + 0.30 * (tt_ / sd) ** 2
            if e["type"] == "bag" and "fill_at" in e["_t"]:
                for i in range(len(e["sweets"])): ev.append((e["_t"]["fill_at"] + e.get("fill_dur", 1.2) * i / max(1, len(e["sweets"])), pop, .4))
            if e["type"] == "glasses":
                for r in e["_t"].get("squash_at", []) + e["_t"].get("water_at", []):
                    if r >= 0: ev.append((r + .1, pop, .5))
                for key in ("split_at", "again_at"):
                    if key in e["_t"]: ev.append((e["_t"][key], whoosh, .5))
                if "mix_at" in e["_t"]: ev.append((e["_t"]["mix_at"], ding, .6))
            if e["type"] == "dice" and e.get("roll", True):
                for i in range(len(e["faces"])): ev.append((e["_at"] + .6 + .3 * i, clack, .7))
        if "_timer" in sc:
            a, b = sc["_timer"]
            for i in range(int(b - a)): ev.append((a + .1 + i, tick, .7))
    if spec.get("sfx") is False: ev = []              # "sfx": false = voice only
    v, vsr = sf.read(f"{out}/voice.wav")
    v = np.interp(np.arange(int(len(v) * SR / vsr)) / SR, np.arange(len(v)) / vsr, v)
    fx = np.zeros(int((tl["total"] + 1) * SR))
    for t, g, gain in ev:
        s = g() * gain; i = int(max(0, t) * SR); fx[i:i + len(s)] += s[:len(fx) - i]
    fx = fx / max(1e-6, np.abs(fx).max()) * .32
    m = fx[:max(len(v), int(tl["total"] * SR))]; m[:len(v)] += v; m = m / np.abs(m).max() * .93
    sf.write(f"{out}/mix.wav", np.stack([m, m], 1), SR)

# ------------------------------------------------------------------ QA contact sheet
def contact(spec, tl, out):
    shots = []
    for si, sc in enumerate(spec["scenes"]):
        st, en = tl["scenes"][si]["start"], tl["scenes"][si]["end"]
        shots.append((si, en - 0.25))
        if "_timer" in sc: shots.append((si, sc["_timer"][0] + 0.5))
    shots = sorted(set(shots), key=lambda x: x[1]); cols = 6; tw, th = 270, 480
    sheet = Image.new("RGB", (cols * tw, math.ceil(len(shots) / cols) * (th + 30)), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    for i, (si, T) in enumerate(shots):
        x, y = (i % cols) * tw, (i // cols) * (th + 30)
        sheet.paste(frame(si, T).resize((tw, th)), (x, y))
        d.text((x + 6, y + th + 4), f"{spec['scenes'][si].get('id', si)} @{T:.1f}s", fill=(255, 255, 255))
    sheet.save(f"{out}/contact.jpg", quality=88)

# ------------------------------------------------------------------ export for the Remotion renderer
def export_props(spec, tl, out, spec_path, report):
    scenes = []
    for si, sc in enumerate(spec["scenes"]):
        els = []
        for e in sc.get("show", []):
            d = {k: v for k, v in e.items() if not k.startswith("_")}
            d["at"] = e["_at"]; d["until"] = e["_until"]; d["A"] = e["_t"]
            els.append(d)
        scenes.append({"id": sc.get("id", str(si)), "start": tl["scenes"][si]["start"], "end": tl["scenes"][si]["end"],
                       "timer": list(sc["_timer"]) if "_timer" in sc else None, "timer_label": sc.get("timer_label", "have a think"), "transition": sc.get("transition"), "cut": sc.get("cut"), "show": els})
    lines = [dict(l, words=[{"t0": round(a, 3), "t1": round(b, 3), "w": w} for a, b, w in line_words(l)]) for l in tl["lines"]]
    props = {"id": os.path.basename(out.rstrip("/")), "total": tl["total"], "theme": spec.get("theme", "paper"), "meta": spec.get("meta", {}), "sfx": spec.get("sfx", True), "scenes": scenes, "lines": lines}
    json.dump(props, open(f"{out}/props.json", "w"), indent=1, ensure_ascii=False)
    meta = dict(spec.get("meta", {})); meta["duration"] = round(tl["total"], 2); meta["spec"] = os.path.basename(spec_path); meta["renderer"] = "remotion"
    json.dump(meta, open(f"{out}/meta.json", "w"), indent=1)
    report = [r for r in report if "content" not in r]   # layout is done (and auto-fitted) by the renderer
    report.insert(0, f"duration {tl['total']:.1f}s, scenes {len(spec['scenes'])}")
    open(f"{out}/report.txt", "w").write("\n".join(report) + "\n"); print("\n".join(report)); print("props:", f"{out}/props.json")

# ------------------------------------------------------------------ main
def main():
    spec_path, out = sys.argv[1], sys.argv[2]; stills = "--stills" in sys.argv
    os.makedirs(f"{out}/scenes", exist_ok=True)
    spec = json.load(open(spec_path))
    apply_theme(spec["theme"] if spec.get("theme") in THEMES else "neon")   # Remotion has its own theme colours: remotion/src/themes.json
    for si, sc in enumerate(spec["scenes"]):
        if not sc.get("say"): sys.exit(f"scene {si} has no 'say' lines")
    tl = synth(spec, out)
    report = prepare(spec, tl)
    if "--export" in sys.argv:                      # Remotion renderer: hand over resolved timings, skip PIL frames
        export_props(spec, tl, out, spec_path, report); return
    init_worker(spec, tl)
    contact(spec, tl, out)
    if not stills:
        sfx_mix(spec, tl, out)
        with Pool(max(1, min(4, os.cpu_count() or 1)), initializer=init_worker, initargs=(spec, tl)) as pool:
            list(pool.imap_unordered(render_scene, [(si, out) for si in range(len(spec["scenes"]))]))
        with open(f"{out}/scenes/list.txt", "w") as f:
            for si in range(len(spec["scenes"])): f.write(f"file 's{si:02d}.mp4'\n")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{out}/scenes/list.txt", "-c", "copy", f"{out}/scenes/video_only.mp4"], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{out}/scenes/video_only.mp4", "-i", f"{out}/mix.wav", "-map", "0:v", "-map", "1:a",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", f"{out}/video.tmp.mp4"], check=True)
        os.replace(f"{out}/video.tmp.mp4", f"{out}/video.mp4")
    meta = dict(spec.get("meta", {})); meta["duration"] = round(tl["total"], 2); meta["spec"] = os.path.basename(spec_path)
    json.dump(meta, open(f"{out}/meta.json", "w"), indent=1)
    report.insert(0, f"duration {tl['total']:.1f}s, scenes {len(spec['scenes'])}")
    open(f"{out}/report.txt", "w").write("\n".join(report) + "\n"); print("\n".join(report))
    print("contact sheet:", f"{out}/contact.jpg", "" if stills else f"\nvideo: {out}/video.mp4")

if __name__ == "__main__":
    main()
