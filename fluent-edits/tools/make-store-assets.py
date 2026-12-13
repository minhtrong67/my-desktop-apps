#!/usr/bin/env python3
"""Microsoft Store + MSIX artwork for Fluent Edit (Pillow only).

Writes
  msix/Assets/*            MSIX tile / app-list / taskbar icons (all scales + target sizes, transparent background)
  store-logos/*            Partner Center "Store logos": 9:16 poster, 1:1 box art, and 1:1 tile icons (transparent background)
Run after `python3 tools/make-icons.py` (it reuses its master icon):  python3 tools/make-store-assets.py
"""
import importlib.util
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("mk", ROOT / "tools" / "make-icons.py")
mk = importlib.util.module_from_spec(spec); spec.loader.exec_module(mk)
MASTER = mk.draw_icon(False)            # 1024 px, transparent corners
ASSETS = ROOT / "msix" / "Assets"; ASSETS.mkdir(parents=True, exist_ok=True)
LOGOS = ROOT / "store-logos"; LOGOS.mkdir(exist_ok=True)


def fit(size_w, size_h, ratio=0.84):
    """Transparent canvas with the icon centred; `ratio` of the shorter side."""
    side = int(min(size_w, size_h) * ratio)
    ic = MASTER.resize((side, side), Image.LANCZOS)
    cv = Image.new("RGBA", (size_w, size_h), (0, 0, 0, 0))
    cv.alpha_composite(ic, ((size_w - side) // 2, (size_h - side) // 2))
    return cv


SCALES = (100, 125, 150, 200, 400)
def scaled(name, w, h, ratio):
    for sc in SCALES:
        fit(round(w * sc / 100), round(h * sc / 100), ratio).save(ASSETS / f"{name}.scale-{sc}.png")

# tiles / list icons (the 44 px icon fills its canvas, like Windows 11 app icons)
scaled("Square44x44Logo", 44, 44, 1.0)
scaled("Square71x71Logo", 71, 71, 0.80)
scaled("Square150x150Logo", 150, 150, 0.72)
scaled("Square310x310Logo", 310, 310, 0.66)
scaled("Wide310x150Logo", 310, 150, 0.72)
scaled("StoreLogo", 50, 50, 1.0)
for n in (16, 24, 32, 48, 256):                      # taskbar, Explorer, Start list, Alt+Tab
    for alt in ("", "_altform-unplated", "_altform-lightunplated"):
        fit(n, n, 1.0).save(ASSETS / f"Square44x44Logo.targetsize-{n}{alt}.png")

# ----- Partner Center "Store logos" -----
for n in (71, 150, 300):                             # 1:1 tile icons: transparent background
    fit(n, n, 0.9).save(LOGOS / f"tile-{n}x{n}.png")

FONT = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
FONT2 = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"

def backdrop(w, h):
    """Deep Fluent blue with soft translucent discs (acrylic layers)."""
    k = 1
    bg = mk.gradient(w, h, (0x0B, 0x2A, 0x5E), (0x1B, 0x7B, 0xE0), 150).convert("RGBA")
    d = Image.new("RGBA", (w, h), (0, 0, 0, 0)); dd = ImageDraw.Draw(d)
    m = max(w, h)
    for cx, cy, r, a in ((0.95, 0.95, 0.62, 34), (0.0, 0.62, 0.36, 26), (0.92, 0.18, 0.26, 22)):
        dd.ellipse(((cx - r) * m, (cy - r) * m + (h - m) * 0.0, (cx + r) * m, (cy + r) * m), fill=(255, 255, 255, a))
    d = d.filter(ImageFilter.GaussianBlur(m * 0.004))
    bg.alpha_composite(d)
    return bg

def art(w, h, text=True):
    bg = backdrop(w, h)
    side = int(w * (0.62 if h > w else 0.5))
    ic = MASTER.resize((side, side), Image.LANCZOS)
    y = int(h * (0.27 if h > w else 0.2)) if text else (h - side) // 2
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sh.paste((0, 12, 50, 120), ((w - side) // 2, y + side // 14, (w + side) // 2, y + side + side // 14), ic.getchannel("A"))
    bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(side * 0.05)))
    bg.alpha_composite(ic, ((w - side) // 2, y))
    if text:
        d = ImageDraw.Draw(bg)
        f1 = ImageFont.truetype(FONT, int(w * 0.095)); f2 = ImageFont.truetype(FONT2, int(w * 0.04))
        ty = y + side + int(h * 0.05)
        d.text((w / 2, ty), "Fluent Edit", font=f1, fill=(255, 255, 255, 255), anchor="mt")
        d.text((w / 2, ty + int(w * 0.13)), "Simple video editing for Windows", font=f2, fill=(255, 255, 255, 215), anchor="mt")
    return bg.convert("RGB")

for w, h in ((720, 1080), (1440, 2160)):
    art(w, h).save(LOGOS / f"poster-{w}x{h}.png")
for n in (1080, 2160):
    art(n, n).save(LOGOS / f"boxart-{n}x{n}.png")
print("Store assets written to", ASSETS, "and", LOGOS)
