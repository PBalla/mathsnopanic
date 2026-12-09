"""Visual themes. A theme sets background, palette, fonts and caption style; layout and animation stay the same.
Pick one per video with "theme": "<name>" in the spec (default "neon")."""
import numpy as np
from PIL import Image, ImageFilter

W, H = 1080, 1920
# font roles -> (source, family, file-variant). "inter" = system Inter; "fs" = @fontsource package (fetched by setup.sh)
INTER = {"black": ("inter", "InterDisplay-Black.otf"), "xbold": ("inter", "InterDisplay-ExtraBold.otf"),
         "bold": ("inter", "Inter-Bold.otf"), "semi": ("inter", "Inter-SemiBold.otf")}

def _noise(img, amt, seed=1):
    a = np.asarray(img, np.float32)
    a += np.random.default_rng(seed).normal(0, amt, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def _blobs(base, blobs):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    img = np.zeros((H, W, 3), np.float32) + np.array(base, np.float32)
    for cx, cy, r, col, s in blobs:
        d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
        img += np.clip(1 - d, 0, 1)[..., None] ** 2 * (np.array(col, np.float32) - np.array(base, np.float32)) * s
    return img, xx, yy

def bg_neon(t):
    img, xx, yy = _blobs(t["bg"], [(150, 250, 750, (134, 50, 236), .55), (980, 1500, 800, (255, 70, 176), .28), (900, 300, 500, (54, 130, 255), .3)])
    img[((xx % 54 < 3) & (yy % 54 < 3))] += 14
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))

def bg_chalk(t):
    img, xx, yy = _blobs(t["bg"], [(540, 900, 1100, (52, 88, 68), .6)])
    rng = np.random.default_rng(4)
    smear = np.zeros((H, W), np.float32)
    for _ in range(14):                                   # faint eraser smudges
        y = rng.uniform(150, 1800); x0 = rng.uniform(-200, 600); w = rng.uniform(300, 900); h = rng.uniform(40, 120)
        smear[int(y):int(y + h), max(0, int(x0)):min(W, int(x0 + w))] += rng.uniform(4, 10)
    smear = np.asarray(Image.fromarray(np.clip(smear * 6, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40)), np.float32) / 6
    img += smear[..., None]
    vig = np.clip(np.sqrt(((xx - 540) / 700) ** 2 + ((yy - 960) / 1200) ** 2), 0, 1.4)
    img *= (1 - 0.25 * vig ** 2)[..., None]
    return _noise(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)), 5)

def bg_notebook(t):
    im = Image.new("RGB", (W, H), t["bg"]); a = np.asarray(im, np.float32).copy()
    for y in range(250, H, 64): a[y:y + 3, :] = (196, 216, 238)
    a[:, 118:122] = (236, 150, 150)
    for cy in (420, 960, 1500): a[cy - 18:cy + 18, 40:76] = (232, 226, 210)  # punched holes
    return _noise(Image.fromarray(a.astype(np.uint8)), 3)

def bg_pop(t):
    a = np.zeros((H, W, 3), np.float32) + np.array(t["bg"], np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    for cx, cy in ((0, 0), (W, H)):                       # halftone corners
        d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2); r = np.clip(14 - d / 55, 0, 14)
        gx, gy = (xx % 36) - 18, (yy % 36) - 18
        a[(gx ** 2 + gy ** 2) < r ** 2] = (240, 170, 20)
    return Image.fromarray(a.astype(np.uint8))

def bg_clean(t):
    img, _, _ = _blobs(t["bg"], [(100, 200, 700, (199, 210, 254), .7), (1000, 1700, 800, (254, 205, 211), .6)])
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))

THEMES = {
    "neon": {"bg": (14, 10, 36), "card": (30, 24, 66), "card2": (44, 36, 92), "dim": (60, 54, 100),
             "col": {"white": (248, 248, 255), "muted": (160, 156, 200), "lime": (183, 243, 74), "pink": (255, 77, 141),
                     "cyan": (61, 220, 255), "yellow": (255, 210, 63), "red": (255, 92, 92)},
             "dark": (14, 10, 36), "fonts": INTER, "cap": {"fill": (248, 248, 255), "stroke": (10, 6, 24), "active": (183, 243, 74), "w": 10},
             "draw": bg_neon},
    "chalkboard": {"bg": (34, 62, 48), "card": (44, 78, 60), "card2": (58, 96, 76), "dim": (80, 112, 94),
             "col": {"white": (242, 242, 232), "muted": (190, 206, 194), "lime": (190, 236, 140), "pink": (248, 170, 186),
                     "cyan": (160, 220, 236), "yellow": (246, 226, 134), "red": (246, 140, 140)},
             "dark": (26, 48, 36), "fonts": {"black": ("fs", "caveat", "latin-700-normal"), "xbold": ("fs", "caveat", "latin-700-normal"),
                                              "bold": ("fs", "patrick-hand", "latin-400-normal"), "semi": ("fs", "patrick-hand", "latin-400-normal")},
             "size": 1.12, "cap": {"fill": (242, 242, 232), "stroke": (20, 40, 30), "active": (246, 226, 134), "w": 8}, "draw": bg_chalk},
    "notebook": {"bg": (251, 247, 236), "card": (255, 255, 255), "card2": (236, 230, 214), "dim": (206, 200, 184),
             "col": {"white": (29, 42, 74), "muted": (96, 106, 136), "lime": (34, 150, 88), "pink": (214, 38, 61),
                     "cyan": (31, 111, 209), "yellow": (245, 197, 24), "red": (214, 38, 61)},
             "dark": (29, 42, 74), "fonts": {k: ("fs", "patrick-hand", "latin-400-normal") for k in ("black", "xbold", "bold", "semi")},
             "size": 1.12, "cap": {"fill": (29, 42, 74), "stroke": (255, 255, 255), "active": (214, 38, 61), "w": 10}, "draw": bg_notebook},
    "pop": {"bg": (255, 210, 63), "card": (255, 255, 255), "card2": (255, 236, 176), "dim": (230, 186, 60),
             "col": {"white": (20, 20, 20), "muted": (90, 70, 20), "lime": (31, 163, 91), "pink": (255, 62, 127),
                     "cyan": (45, 108, 223), "yellow": (255, 130, 0), "red": (230, 40, 40)},
             "dark": (20, 20, 20), "fonts": {"black": ("fs", "fredoka", "latin-700-normal"), "xbold": ("fs", "fredoka", "latin-700-normal"),
                                              "bold": ("fs", "fredoka", "latin-600-normal"), "semi": ("fs", "fredoka", "latin-600-normal")},
             "size": 1.0, "cap": {"fill": (255, 255, 255), "stroke": (20, 20, 20), "active": (255, 62, 127), "w": 12}, "draw": bg_pop},
    "clean": {"bg": (244, 246, 250), "card": (255, 255, 255), "card2": (232, 236, 244), "dim": (203, 211, 225),
             "col": {"white": (15, 23, 42), "muted": (100, 116, 139), "lime": (79, 70, 229), "pink": (244, 63, 94),
                     "cyan": (14, 165, 164), "yellow": (245, 158, 11), "red": (220, 38, 38)},
             "dark": (15, 23, 42), "fonts": {"black": ("fs", "montserrat", "latin-900-normal"), "xbold": ("fs", "montserrat", "latin-800-normal"),
                                              "bold": ("fs", "montserrat", "latin-700-normal"), "semi": ("fs", "montserrat", "latin-600-normal")},
             "size": 0.95, "cap": {"fill": (15, 23, 42), "stroke": (255, 255, 255), "active": (79, 70, 229), "w": 10}, "draw": bg_clean},
}
FONTSOURCE = sorted({v[1] for t in THEMES.values() for v in t["fonts"].values() if v[0] == "fs"})
