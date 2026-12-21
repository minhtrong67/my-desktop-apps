#!/usr/bin/env python3
"""
Fluent File - icon generator (Fluent blue squircle with a white folder)

Generates every raster asset the project needs from code, so the icons stay
reproducible and can be re-themed by editing the palette below.

    pip install pillow
    python tools/generate_icons.py

Outputs
  src-tauri/icons/            app icon set (png, ico, icns)
  src-tauri/icons/installer/  installer.ico, uninstall.ico, NSIS + WiX imagery
  src/assets/logo.svg         in-app logo
  assets/                     web assets (favicon, touch icon, social card)
"""
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "src-tauri" / "icons"
INSTALLER = ICONS / "installer"
for d in (ICONS, INSTALLER):
    d.mkdir(parents=True, exist_ok=True)

# --- palette (Fluent accent blue tile, white folder) -------
TILE_TOP, TILE_BOT = (86, 186, 255), (0, 90, 190)       # blue squircle, light at the top
FOLDER_TOP, FOLDER_BOT = (255, 255, 255), (208, 228, 249)
GLYPH = (0, 99, 190)                                    # the F
SHADOW = (0, 28, 80)
ACCENT = (0, 103, 192)       # #0067C0 install badge
DANGER = (196, 43, 28)       # #C42B1C uninstall badge
SURFACE = (243, 243, 243)    # installer background (Windows 11 base layer)
WHITE = (255, 255, 255)

DESIGN = 1024
K = 2  # supersampling


def s(v):
    return int(round(v * K))


TILE = (48, 48, 976, 976)     # squircle
TILE_R = 224
SHEETS = [((300, 168, 792, 552), 58, 70), ((232, 236, 724, 600), 58, 120)]  # two glass sheets behind the folder: (box, radius, alpha)
FOLDER_PARTS = [((160, 348, 472, 500), 54), ((152, 404, 872, 816), 78)]       # tab, body (drawn as one shape)
FOLDER_Y = (348, 816)
F_BARS = []  # (the F monogram was removed; bars of ((x0, y0, x1, y1), radius) can be listed here)


def gradient(size, top, bottom, y0, y1):
    w, h = size
    g = Image.new("RGBA", size)
    gd = ImageDraw.Draw(g)
    for y in range(h):
        t = min(1, max(0, (y - y0) / max(1, (y1 - y0))))
        gd.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,))
    return g


def grad_rrect(img, box, r, top, bottom):
    x0, y0, x1, y1 = box
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((s(x0), s(y0), s(x1), s(y1)), radius=s(r), fill=255)
    img.paste(gradient(img.size, top, bottom, s(y0), s(y1)), (0, 0), mask)


def shadow(img, box, r, dy, blur, alpha, color=SHADOW):
    x0, y0, x1, y1 = box
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle((s(x0), s(y0 + dy), s(x1), s(y1 + dy)), radius=s(r), fill=color + (alpha,))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(s(blur))))


def fit_to_canvas(img, fill=0.96):
    """Windows icons use (almost) the whole canvas: scale the artwork to ~96% of the width, centred.
    The soft shadow around the folder is kept (cropped with a margin) so it fades out instead of ending in a hard edge."""
    alpha = img.getchannel("A").point(lambda v: 255 if v > 70 else 0)
    core = alpha.getbbox()
    pad = round(max(core[2] - core[0], core[3] - core[1]) * 0.14)
    box = (max(0, core[0] - pad), max(0, core[1] - pad), min(img.width, core[2] + pad), min(img.height, core[3] + pad))
    art = img.crop(box)
    scale = DESIGN * fill / max(core[2] - core[0], core[3] - core[1])
    art = art.resize((max(1, round(art.width * scale)), max(1, round(art.height * scale))), Image.LANCZOS)
    out = Image.new("RGBA", (DESIGN, DESIGN), (0, 0, 0, 0))
    cx, cy = (core[0] + core[2]) / 2, (core[1] + core[3]) / 2
    out.alpha_composite(art, (round(DESIGN / 2 - (cx - box[0]) * scale), round(DESIGN / 2 - (cy - box[1]) * scale)))
    return out


def badge(img, kind, cx, cy, r):
    s = lambda v: int(round(v))  # noqa: E731  (badge is drawn on the final 1024 canvas)
    d = ImageDraw.Draw(img)
    ring = r + 22
    d.ellipse((s(cx - ring), s(cy - ring), s(cx + ring), s(cy + ring)), fill=WHITE)
    d.ellipse((s(cx - r), s(cy - r), s(cx + r), s(cy + r)), fill=ACCENT if kind == "install" else DANGER)
    w = 30
    if kind == "install":  # arrow down + tray
        d.rounded_rectangle((s(cx - w / 2), s(cy - 80), s(cx + w / 2), s(cy + 18)), radius=s(8), fill=WHITE)
        d.polygon([(s(cx - 58), s(cy - 4)), (s(cx + 58), s(cy - 4)), (s(cx), s(cy + 62))], fill=WHITE)
        d.rounded_rectangle((s(cx - 66), s(cy + 72), s(cx + 66), s(cy + 72 + w)), radius=s(8), fill=WHITE)
    else:  # cross
        d.line([(s(cx - 52), s(cy - 52)), (s(cx + 52), s(cy + 52))], fill=WHITE, width=s(w))
        d.line([(s(cx + 52), s(cy - 52)), (s(cx - 52), s(cy + 52))], fill=WHITE, width=s(w))


def render(variant="app", detail=True):
    img = Image.new("RGBA", (s(DESIGN), s(DESIGN)), (0, 0, 0, 0))
    shadow(img, TILE, TILE_R, 20, 26, 70)  # soft ground shadow
    grad_rrect(img, TILE, TILE_R, TILE_TOP, TILE_BOT)
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(tuple(s(v) for v in TILE), radius=s(TILE_R), fill=255)
    gloss = Image.new("RGBA", img.size, (0, 0, 0, 0))  # light falling on the top-left of the tile
    ImageDraw.Draw(gloss).ellipse((s(-220), s(-340), s(760), s(420)), fill=(255, 255, 255, 62))
    gloss = gloss.filter(ImageFilter.GaussianBlur(s(70)))
    img.alpha_composite(Image.composite(gloss, Image.new("RGBA", img.size, (0, 0, 0, 0)), mask))
    if detail:  # glass sheets peeking out behind the folder (left out at small sizes)
        for box, r, a in SHEETS:
            layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
            ImageDraw.Draw(layer).rounded_rectangle(tuple(s(v) for v in box), radius=s(r), fill=(255, 255, 255, a))
            img.alpha_composite(layer)
    shadow(img, FOLDER_PARTS[1][0], 78, 14, 16, 70)  # depth under the folder
    fm = Image.new("L", img.size, 0)
    for box, r in FOLDER_PARTS:
        ImageDraw.Draw(fm).rounded_rectangle(tuple(s(v) for v in box), radius=s(r), fill=255)
    img.paste(gradient(img.size, FOLDER_TOP, FOLDER_BOT, s(FOLDER_Y[0]), s(FOLDER_Y[1])), (0, 0), fm)
    gd = ImageDraw.Draw(img)
    for box, r in F_BARS:
        gd.rounded_rectangle(tuple(s(v) for v in box), radius=s(r), fill=GLYPH + (255,))
    out = img.resize((DESIGN, DESIGN), Image.LANCZOS)
    out = fit_to_canvas(out)
    if variant != "app":
        badge(out, variant, 790, 790, 120)
    return out


def _hex(c):
    return "#%02X%02X%02X" % tuple(c)


def logo_svg_inner():
    """The logo as SVG elements (viewBox 0 0 1024 1024); the same drawing as render()."""
    x0, y0, x1, y1 = TILE
    o = ["<defs>",
         '<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (_hex(TILE_TOP), _hex(TILE_BOT)),
         '<linearGradient id="folder" gradientUnits="userSpaceOnUse" x1="0" y1="%d" x2="0" y2="%d"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (FOLDER_Y[0], FOLDER_Y[1], _hex(FOLDER_TOP), _hex(FOLDER_BOT)),
         '<clipPath id="tileclip"><rect x="%d" y="%d" width="%d" height="%d" rx="%d"/></clipPath>' % (x0, y0, x1 - x0, y1 - y0, TILE_R),
         '<filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="26"/></filter>',
         '<filter id="gloss" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>',
         "</defs>",
         '<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="%s" opacity=".28" filter="url(#soft)" transform="translate(0 20)"/>' % (x0, y0, x1 - x0, y1 - y0, TILE_R, _hex(SHADOW)),
         '<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="url(#tile)"/>' % (x0, y0, x1 - x0, y1 - y0, TILE_R),
         '<g clip-path="url(#tileclip)"><ellipse cx="270" cy="40" rx="490" ry="380" fill="#FFFFFF" opacity=".24" filter="url(#gloss)"/></g>']
    for (bx0, by0, bx1, by1), r, a in SHEETS:
        o.append('<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="#FFFFFF" opacity="%.2f"/>' % (bx0, by0, bx1 - bx0, by1 - by0, r, a / 255))
    bx0, by0, bx1, by1 = FOLDER_PARTS[1][0]
    o.append('<rect x="%d" y="%d" width="%d" height="%d" rx="78" fill="%s" opacity=".28" filter="url(#soft)" transform="translate(0 14)"/>' % (bx0, by0, bx1 - bx0, by1 - by0, _hex(SHADOW)))
    for (bx0, by0, bx1, by1), r in FOLDER_PARTS:
        o.append('<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="url(#folder)"/>' % (bx0, by0, bx1 - bx0, by1 - by0, r))
    for (bx0, by0, bx1, by1), r in F_BARS:
        o.append('<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="%s"/>' % (bx0, by0, bx1 - bx0, by1 - by0, r, _hex(GLYPH)))
    return "\n".join(o)


def write_svg(path):
    Path(path).write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="512" height="512" role="img" aria-label="Fluent File">\n' + logo_svg_inner() + "\n</svg>", encoding="utf-8")


def write_banner(path):
    """README banner: soft blue panel with the logo and the name (the text lines are kept from the existing banner)."""
    old = Path(path).read_text(encoding="utf-8")
    text = re.findall(r"<text[\s\S]*?</text>", old)
    head = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="300" viewBox="0 0 1280 300" role="img" aria-label="Fluent File">\n  <defs>\n    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EAF3FF"/><stop offset="1" stop-color="#F6F8FC"/></linearGradient>\n    <radialGradient id="glow" cx="0.85" cy="0.1" r="0.7"><stop offset="0" stop-color="#7DB9F2" stop-opacity=".55"/><stop offset="1" stop-color="#7DB9F2" stop-opacity="0"/></radialGradient>\n  </defs>\n  <rect width="1280" height="300" rx="18" fill="url(#bg)"/>\n  <rect width="1280" height="300" rx="18" fill="url(#glow)"/>\n  <svg x="96" y="62" width="176" height="176" viewBox="0 0 1024 1024">\n'
    Path(path).write_text(head + logo_svg_inner() + "\n  </svg>\n  " + "\n  ".join(text) + "\n</svg>\n", encoding="utf-8")


def save_png_set(master_img, folder):
    sizes = {"32x32.png": 32, "64x64.png": 64, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512}
    for name, px in sizes.items():
        frame("app", px).save(folder / name) if px <= 64 else master_img.resize((px, px), Image.LANCZOS).save(folder / name)
    for px in (30, 44, 71, 89, 107, 142, 150, 284, 310):
        (frame("app", px) if px <= 48 else master_img.resize((px, px), Image.LANCZOS)).save(folder / f"Square{px}x{px}Logo.png")
    frame("app", 50).save(folder / "StoreLogo.png")


ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
_cache = {}


def master(variant, detail):
    key = (variant, detail)
    if key not in _cache:
        _cache[key] = render(variant, detail)
    return _cache[key]


def frame(variant, px):
    """One ICO frame. Sizes up to 32 px use the simplified artwork and a light sharpen, so the 16/24/32 px icons
    (taskbar, title bar, file list) stay crisp instead of looking like a blurred copy of the big one."""
    small = px <= 32
    im = master(variant, not small).resize((px, px), Image.LANCZOS)
    if px <= 48:
        im = im.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70 if small else 40, threshold=2))
    return im


def save_ico(path, variant="app"):
    """Writes a multi-size .ico (PNG frames, Windows Vista and later) with the artwork tuned per size."""
    import io
    import struct
    blobs = []
    for px in ICO_SIZES:
        b = io.BytesIO()
        frame(variant, px).save(b, format="PNG", optimize=True)
        blobs.append((px, b.getvalue()))
    head = struct.pack("<HHH", 0, 1, len(blobs))
    offset = 6 + 16 * len(blobs)
    entries, data = b"", b""
    for px, blob in blobs:
        entries += struct.pack("<BBBBHHII", px % 256, px % 256, 0, 0, 1, 32, len(blob), offset)
        data += blob
        offset += len(blob)
    Path(path).write_bytes(head + entries + data)

# --- app icon set -------------------------------------------------------------
app = master("app", True)
write_svg(ROOT / "src" / "assets" / "logo.svg")
write_banner(ROOT / "assets" / "banner.svg")
save_png_set(app, ICONS)
save_ico(ICONS / "icon.ico", "app")
app.resize((512, 512), Image.LANCZOS).save(ICONS / "icon.icns")

# --- installer / uninstaller icons -------------------------------------------
save_ico(INSTALLER / "installer.ico", "install")
save_ico(INSTALLER / "uninstall.ico", "uninstall")
render("install").resize((256, 256), Image.LANCZOS).save(INSTALLER / "installer.png")
render("uninstall").resize((256, 256), Image.LANCZOS).save(INSTALLER / "uninstall.png")


def vertical_gradient(size, top, bottom):
    return gradient(size, top, bottom, 0, size[1]).convert("RGB")


def with_logo(base, logo, xy):
    base.paste(logo, xy, logo)


header = Image.new("RGB", (150, 57), WHITE)
with_logo(header, frame("app", 44), (100, 6))
header.save(INSTALLER / "nsis-header.bmp")

header_un = Image.new("RGB", (150, 57), WHITE)
with_logo(header_un, frame("uninstall", 44), (100, 6))
header_un.save(INSTALLER / "nsis-header-uninstall.bmp")

side = vertical_gradient((164, 314), SURFACE, (203, 224, 247))
with_logo(side, app.resize((96, 96), Image.LANCZOS), (34, 40))
side.save(INSTALLER / "nsis-sidebar.bmp")

banner = Image.new("RGB", (493, 58), WHITE)
with_logo(banner, frame("app", 44), (442, 7))
banner.save(INSTALLER / "wix-banner.bmp")

dialog = Image.new("RGB", (493, 312), WHITE)
dialog.paste(vertical_gradient((164, 312), SURFACE, (203, 224, 247)), (0, 0))
with_logo(dialog, app.resize((96, 96), Image.LANCZOS), (34, 40))
dialog.save(INSTALLER / "wix-dialog.bmp")

# --- web assets ---------------------------------------------------------------
WEB = ROOT / "assets"
WEB.mkdir(exist_ok=True)
app.resize((512, 512), Image.LANCZOS).save(WEB / "icon-512.png")
app.resize((180, 180), Image.LANCZOS).save(WEB / "apple-touch-icon.png")
app.resize((32, 32), Image.LANCZOS).save(WEB / "favicon-32.png")

card = Image.new("RGB", (1200, 630), SURFACE)
cd = ImageDraw.Draw(card)
cd.ellipse((720, -160, 1400, 520), fill=(214, 232, 250))
cd.ellipse((880, 250, 1400, 770), fill=(188, 214, 244))
with_logo(card, app.resize((420, 420), Image.LANCZOS), (700, 105))


def font(size, bold=False):
    for name in (("segoeuib.ttf" if bold else "segoeui.ttf"), ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), "Arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


cd.text((80, 190), "Fluent File", font=font(86, True), fill=(26, 26, 26))
cd.text((84, 306), "A simple, fast file manager", font=font(36), fill=(92, 92, 92))
cd.text((84, 354), "Microsoft Fluent Design - built with Tauri", font=font(36), fill=(92, 92, 92))
card.save(WEB / "og-image.png")


# --- Microsoft Store / MSIX assets ----------------------------------------------
# Transparent PNGs, one file per scale (100 / 200 / 400 %) plus the target-size icons of the app list and the Store listing images.
# The artwork is cropped to what is drawn, scaled to a share of the tile and centred, so it keeps its own proportions and sits in the
# middle of every tile (square, wide, splash) instead of floating in a padded square.
STORE = ICONS / "store"

STORE.mkdir(parents=True, exist_ok=True)
_art = master("app", True)
# crop to what is visibly drawn: the soft shadow below alpha 8 is ignored, so no hard edge of it is left at the border of the crop
_art = _art.crop(_art.getchannel("A").point(lambda v: 255 if v > 0 else 0).getbbox())


def tile(w, h, fill_w=None, fill_h=None, bg=(0, 0, 0, 0)):
    """w x h canvas with the artwork centred: it is scaled to fill_w of the width or fill_h of the height, whichever is the limit."""
    canvas = Image.new("RGBA", (w, h), bg)
    k = min((w * fill_w) / _art.width if fill_w else 1e9, (h * fill_h) / _art.height if fill_h else 1e9)
    art = _art.resize((max(1, round(_art.width * k)), max(1, round(_art.height * k))), Image.LANCZOS)
    canvas.alpha_composite(art, ((w - art.width) // 2, (h - art.height) // 2))
    return canvas


# (name, width, height, share of the width, share of the height) at 100 %
TILES = [
    ("Square44x44Logo", 44, 44, 0.92, None), ("Square71x71Logo", 71, 71, 0.66, None), ("Square150x150Logo", 150, 150, 0.66, None),
    ("Wide310x150Logo", 310, 150, None, 0.62), ("Square310x310Logo", 310, 310, 0.62, None), ("StoreLogo", 50, 50, 0.92, None),
    ("SplashScreen", 620, 300, None, 0.42), ("LockScreenLogo", 24, 24, 0.92, None),
]
for name, w, h, fw, fh in TILES:
    for scale in (100, 125, 150, 200, 400):
        f = scale / 100
        if name in ("LockScreenLogo",) and scale not in (100, 200):
            continue
        tile(round(w * f), round(h * f), fw, fh).save(STORE / f"{name}.scale-{scale}.png")
# the icon shown in the app list, taskbar and title bars at fixed pixel sizes (plated and unplated, same artwork)
for px in (16, 24, 32, 48, 256):
    img = frame("app", px) if px <= 48 else tile(px, px, 0.96)
    img.save(STORE / f"Square44x44Logo.targetsize-{px}.png")
    img.save(STORE / f"Square44x44Logo.targetsize-{px}_altform-unplated.png")
    img.save(STORE / f"Square44x44Logo.targetsize-{px}_altform-lightunplated.png")
# Store listing images for Partner Center (folder store-logos/ at the project root), on the brand surface colour
STORE_LOGOS = ROOT / "store-logos"
STORE_LOGOS.mkdir(exist_ok=True)
for old_file in STORE_LOGOS.glob("*.png"):
    old_file.unlink()
# 1:1 app tile icons: 300, 150 and 71 px (transparent)
for px, fillw in ((300, 0.80), (150, 0.80), (71, 0.86)):
    tile(px, px, fillw).save(STORE_LOGOS / f"AppTileIcon_{px}x{px}.png")


def backdrop(w, h):
    """soft blue circles on the surface colour, drawn at 2160-high scale and resized so every size looks the same"""
    k = h / 2160
    img = Image.new("RGBA", (round(w), round(h)), SURFACE + (255,))
    d = ImageDraw.Draw(img)
    if w < h:   # poster
        d.ellipse((-440 * k, -520 * k, 1280 * k, 1200 * k), fill=(214, 232, 250, 255))
        d.ellipse((360 * k, 1040 * k, 1880 * k, 2560 * k), fill=(188, 214, 244, 255))
    else:       # box art
        d.ellipse((-420 * k, -520 * k, 1300 * k, 1200 * k), fill=(214, 232, 250, 255))
        d.ellipse((1000 * k, 1020 * k, 2520 * k, 2540 * k), fill=(188, 214, 244, 255))
    return img


# 1:1 box art: 1080 and 2160 px
for px in (1080, 2160):
    box_art = backdrop(px, px)
    box_art.alpha_composite(tile(px, px, 0.70))
    box_art.convert("RGB").save(STORE_LOGOS / f"BoxArt_{px}x{px}.png")
# 2:3 poster art (Partner Center calls it 9:16): 720 x 1080 and 1440 x 2160 px, drawn once at the large size
big = backdrop(1440, 2160)
big.alpha_composite(tile(1440, 1440, 0.74), (0, 300))
bd = ImageDraw.Draw(big)
bd.text((720, 1760), "Fluent File", font=font(128, True), fill=(26, 26, 26), anchor="mm")
bd.text((720, 1900), "A fast, simple file manager", font=font(60), fill=(92, 92, 92), anchor="mm")
big.convert("RGB").save(STORE_LOGOS / "PosterArt_1440x2160.png")
big.convert("RGB").resize((720, 1080), Image.LANCZOS).save(STORE_LOGOS / "PosterArt_720x1080.png")

print("Icons generated in", ICONS)
