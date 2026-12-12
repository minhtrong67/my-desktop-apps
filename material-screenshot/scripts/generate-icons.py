#!/usr/bin/env python3
"""
Generates every icon of Material Screenshot (Material 3 Expressive style, red).

  pip install cairosvg pillow
  python scripts/generate-icons.py

Output
  assets/icon.svg, assets/icon-small.svg     master artwork (small = simplified for <= 48 px)
  app/public/icon*.svg                       copies used inside the app
  msix/Assets, msix/store                    Microsoft Store / MSIX logo set and listing art
  assets/*.png                               web icons (favicon, PWA, Apple touch)
  src-tauri/icons/*                          32x32, 128x128, 128x128@2x, icon.png, Square*Logo, StoreLogo,
                                             icon.ico (app), installer.ico (setup), uninstaller.ico (uninstall)
  src-tauri/installer/*.bmp                  NSIS header / sidebar bitmaps
Every .ico holds 16 sizes (16 ... 256) so File Explorer is sharp in every view and at every DPI scale.
"""
import io, math, struct
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS, ICONS, INST, PUBLIC = ROOT / "assets", ROOT / "src-tauri" / "icons", ROOT / "src-tauri" / "installer", ROOT / "app" / "public"
MSIX, STORE = ROOT / "msix" / "Assets", ROOT / "msix" / "store"
for d in (ASSETS, ICONS, INST, PUBLIC, MSIX, STORE):
    d.mkdir(parents=True, exist_ok=True)

# Material 3 Expressive red palette (seed #F44336 = Material Red 500)
RED, RED_DEEP = "#F44336", "#BA1A1A"
CONTAINER, ON_CONTAINER = "#FFDAD5", "#73342C"
SURFACE, AMBER, AMBER_DEEP = "#FFF8F7", "#FCDFA6", "#574419"


def cookie(cx, cy, r, amp, lobes, per=8):
    """Closed 'cookie / scalloped' Expressive shape as a smooth cubic SVG path (Catmull-Rom -> Bezier)."""
    n = lobes * per
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        rad = r + amp * math.cos(lobes * t)
        pts.append((cx + rad * math.sin(t), cy - rad * math.cos(t)))
    f = lambda v: f"{v:.1f}"
    d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    for i in range(n):
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        d += (f"C{f(p1[0] + (p2[0] - p0[0]) / 6)} {f(p1[1] + (p2[1] - p0[1]) / 6)} "
              f"{f(p2[0] - (p3[0] - p1[0]) / 6)} {f(p2[1] - (p3[1] - p1[1]) / 6)} {f(p2[0])} {f(p2[1])}")
    return d + "Z"


def sparkle(cx, cy, s):
    """Four pointed Expressive sparkle."""
    k = s * 0.26
    return (f"M{cx} {cy - s} C{cx + k} {cy - k} {cx + k} {cy - k} {cx + s} {cy} "
            f"C{cx + k} {cy + k} {cx + k} {cy + k} {cx} {cy + s} "
            f"C{cx - k} {cy + k} {cx - k} {cy + k} {cx - s} {cy} "
            f"C{cx - k} {cy - k} {cx - k} {cy - k} {cx} {cy - s}Z")


def artwork(level=0):
    """level 0 = full detail (>= 64 px), 1 = small (28-48 px, no dots / sparkle), 2 = micro (<= 24 px, bold shapes only).

    The scalloped body spans ~91% of the canvas with equal margins, which is how Windows draws its own icons, so the
    icon is neither smaller nor larger than its neighbours in File Explorer (Extra large ... Small, List, Details).
    """
    cy = 252                                    # optical centre: leaves room for the depth layer below
    body = cookie(256, cy, 222, 12, 12) if level < 2 else cookie(256, cy, 214, 20, 8, per=10)
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
        f'<path d="{body}" transform="translate(0 {8 if level < 2 else 6})" fill="{RED_DEEP}"/>',   # chunky depth layer
        f'<path d="{body}" fill="{RED}"/>',
    ]
    if level < 2:
        parts += [
            '<rect x="108" y="156" width="296" height="224" rx="40" fill="#690005" opacity=".4"/>',
            f'<rect x="108" y="140" width="296" height="224" rx="40" fill="{SURFACE}"/>',
            f'<path d="M108 180a40 40 0 0 1 40-40h216a40 40 0 0 1 40 40v14H108z" fill="{CONTAINER}"/>',
        ]
        if level == 0:
            parts += [f'<circle cx="146" cy="168" r="9" fill="{RED}"/>',
                      f'<circle cx="174" cy="168" r="9" fill="#F9A825"/>',
                      f'<circle cx="202" cy="168" r="9" fill="#4CAF50"/>']
        parts += [
            f'<rect x="130" y="212" width="252" height="130" rx="24" fill="{CONTAINER}"/>',
            f'<circle cx="328" cy="250" r="22" fill="{AMBER}"/>',
            f'<path d="M130 318v-8l64-66 46 48 34-30 108 70v8a24 24 0 0 1-24 24H154a24 24 0 0 1-24-24z" fill="{RED}"/>',
            f'<path d="M232 342l62-50 88 50z" fill="{ON_CONTAINER}"/>',
        ]
        if level == 0:
            parts += [f'<path d="{sparkle(398, 116, 52)}" fill="{AMBER}" stroke="{SURFACE}" stroke-width="10" stroke-linejoin="round"/>',
                      f'<path d="{sparkle(440, 174, 18)}" fill="{SURFACE}"/>']
    else:
        parts += [
            f'<rect x="92" y="118" width="328" height="278" rx="56" fill="{SURFACE}"/>',
            f'<circle cx="322" cy="206" r="34" fill="{AMBER}"/>',
            f'<path d="M92 340l92-104 70 74 52-44 114 98v4a56 56 0 0 1-56 56H148a56 56 0 0 1-56-56z" fill="{RED}"/>',
            f'<path d="M226 396l74-62 120 62z" fill="{ON_CONTAINER}"/>',
        ]
    parts.append("</svg>")
    return "\n".join(parts)


SVG, SVG_SMALL, SVG_MICRO = artwork(0), artwork(1), artwork(2)
(ASSETS / "icon.svg").write_text(SVG, encoding="utf-8")
(ASSETS / "icon-small.svg").write_text(SVG_SMALL, encoding="utf-8")
(PUBLIC / "icon.svg").write_text(SVG, encoding="utf-8")
(PUBLIC / "icon-small.svg").write_text(SVG_SMALL, encoding="utf-8")

BADGE_SETUP = f"""<circle cx="394" cy="394" r="104" fill="{SURFACE}"/><circle cx="394" cy="394" r="88" fill="{AMBER}"/>
<g transform="translate(394 394) scale(6) translate(-12 -12)"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="{AMBER_DEEP}"/></g>"""
BADGE_UNINSTALL = f"""<circle cx="394" cy="394" r="104" fill="{SURFACE}"/><circle cx="394" cy="394" r="88" fill="#410002"/>
<g transform="translate(394 396) scale(5.4) translate(-12 -12)"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="#FFDAD6"/></g>"""


def with_badge(svg, badge):
    return svg.replace("</svg>", badge + "</svg>") if badge else svg


def png(svg, size):
    return cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size)


def pick(svg_full, svg_small, size, svg_micro=None):
    if size <= 24 and svg_micro:
        return svg_micro
    return svg_small if size <= 48 else svg_full


# 16-24 cover 100-150% scaling of Details / List / Small icons, 32-48 Medium, 64-128 Large, 256 Extra large
ICO_SIZES = (16, 20, 24, 28, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256)


def write_ico(path, full, small, micro, sizes=ICO_SIZES):
    frames = [(s, png(pick(full, small, s, micro), s)) for s in sizes]
    head = struct.pack("<HHH", 0, 1, len(frames))
    off, ent, blob = 6 + 16 * len(frames), b"", b""
    for s, data in frames:
        w = 0 if s >= 256 else s
        ent += struct.pack("<BBBBHHII", w, w, 0, 0, 1, 32, len(data), off)
        blob += data
        off += len(data)
    path.write_bytes(head + ent + blob)


# ---- PNG set ---------------------------------------------------------------
for name, size in {"32x32.png": 32, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512}.items():
    (ICONS / name).write_bytes(png(pick(SVG, SVG_SMALL, size, SVG_MICRO), size))
for name, size in {"icon-192.png": 192, "icon-512.png": 512, "apple-touch-icon.png": 180, "favicon-32.png": 32}.items():
    (ASSETS / name).write_bytes(png(pick(SVG, SVG_SMALL, size, SVG_MICRO), size))

# ---- ICO set (app / setup / uninstall) --------------------------------------
write_ico(ICONS / "icon.ico", SVG, SVG_SMALL, SVG_MICRO)
write_ico(ICONS / "installer.ico", with_badge(SVG, BADGE_SETUP), with_badge(SVG_SMALL, BADGE_SETUP), with_badge(SVG_MICRO, BADGE_SETUP))
write_ico(ICONS / "uninstaller.ico", with_badge(SVG, BADGE_UNINSTALL), with_badge(SVG_SMALL, BADGE_UNINSTALL), with_badge(SVG_MICRO, BADGE_UNINSTALL))


# ---- NSIS bitmaps -----------------------------------------------------------
def gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h), top)
    px = img.load()
    for y in range(h):
        c = tuple(round(top[i] + (bottom[i] - top[i]) * y / (h - 1)) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def blob(img, cx, cy, r, amp, lobes, color, alpha):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    pts = [(cx + (r + amp * math.cos(lobes * t)) * math.cos(t), cy + (r + amp * math.cos(lobes * t)) * math.sin(t))
           for t in [2 * math.pi * i / 240 for i in range(240)]]
    ImageDraw.Draw(layer).polygon(pts, fill=color + (alpha,))
    img.alpha_composite(layer)


def rgba(svg, size):
    return Image.open(io.BytesIO(png(svg, size))).convert("RGBA")


side = gradient(164, 314, (255, 218, 213), (255, 248, 247)).convert("RGBA")
blob(side, 150, 36, 86, 7, 9, (244, 67, 54), 60)
blob(side, 14, 306, 74, 6, 8, (252, 223, 166), 150)
blob(side, 128, 262, 30, 3, 6, (244, 67, 54), 40)
logo = rgba(SVG, 116)
side.alpha_composite(logo, (24, 76))
side.convert("RGB").save(INST / "sidebar.bmp", "BMP")

for name, svg, tint, tone in (("header.bmp", SVG_SMALL, (255, 248, 247), (244, 67, 54)),
                              ("uninstaller-header.bmp", with_badge(SVG_SMALL, BADGE_UNINSTALL), (255, 244, 242), (147, 0, 10))):
    head = Image.new("RGBA", (150, 57), tint + (255,))
    blob(head, 150, 4, 44, 4, 9, tone, 42)
    head.alpha_composite(rgba(svg, 46), (98, 5))
    head.convert("RGB").save(INST / name, "BMP")

# ---- Microsoft Store / MSIX assets ------------------------------------------
# Naming follows the MSIX resource rules (scale-NNN / targetsize-NN / altform-unplated); makepri indexes them.
def canvas(svg, w, h, fill):
    """Icon centred on a transparent w x h canvas, `fill` = icon size as a share of the shorter side."""
    side = round(min(w, h) * fill)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    img.alpha_composite(rgba(pick(SVG, SVG_SMALL, side, SVG_MICRO), side), ((w - side) // 2, (h - side) // 2))
    return img


def save(img, path):
    img.save(path, "PNG", optimize=True)


SCALES = (100, 125, 150, 200, 400)
TILES = {"Square71x71Logo": (71, 71, 0.74), "Square150x150Logo": (150, 150, 0.68), "Square310x310Logo": (310, 310, 0.62),
         "Wide310x150Logo": (310, 150, 0.74), "StoreLogo": (50, 50, 0.92), "SplashScreen": (620, 300, 0.66),
         "Square44x44Logo": (44, 44, 0.96)}
for base, (w, h, fill) in TILES.items():
    for sc in SCALES:
        save(canvas(SVG, round(w * sc / 100), round(h * sc / 100), fill), MSIX / f"{base}.scale-{sc}.png")
    save(canvas(SVG, w, h, fill), MSIX / f"{base}.png")
# taskbar / Start list / title bar icons: every target size, with and without the accent plate behind them
for s in (16, 20, 24, 30, 32, 36, 40, 44, 48, 60, 64, 72, 80, 96, 256):
    img = canvas(SVG, s, s, 1.0)
    save(img, MSIX / f"Square44x44Logo.targetsize-{s}.png")
    save(img, MSIX / f"Square44x44Logo.targetsize-{s}_altform-unplated.png")
    save(img, MSIX / f"Square44x44Logo.targetsize-{s}_altform-lightunplated.png")

# Store listing art (uploaded in Partner Center, not part of the package)
def listing(w, h, fill):
    bg = gradient(w, h, (255, 226, 221), (255, 248, 247)).convert("RGBA")
    blob(bg, round(w * 0.92), round(h * 0.1), round(min(w, h) * 0.34), 6, 9, (244, 67, 54), 55)
    blob(bg, round(w * 0.06), round(h * 0.95), round(min(w, h) * 0.28), 5, 8, (252, 223, 166), 150)
    bg.alpha_composite(canvas(SVG, w, h, fill))
    return bg


save(listing(300, 300, 0.62).convert("RGB"), STORE / "app-tile-300x300.png")
save(listing(1080, 1080, 0.6).convert("RGB"), STORE / "box-art-1080x1080.png")
save(listing(720, 1080, 0.74).convert("RGB"), STORE / "poster-720x1080.png")
print("Icons generated.")
