#!/usr/bin/env python3
"""Regenerates every icon asset from the SVG sources in assets/.

Needs: rsvg-convert (librsvg) and Pillow.  Usage:  python3 scripts/make-icons.py
Small sizes (16-32 px) use a simplified glyph so the icon stays recognisable in Explorer lists,
the taskbar and the title bar; large sizes use the full detailed artwork.
"""
import io, os, struct, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
A = os.path.join(ROOT, "assets")
T = os.path.join(ROOT, "src-tauri")
ICONS = os.path.join(T, "icons")
STORE = os.path.join(ROOT, "store-assets")
for d in (ICONS, STORE):
    os.makedirs(d, exist_ok=True)

def svg_for(px):
    if px <= 32: return "icon-small.svg"
    if px <= 64: return "icon-mid.svg"
    return "icon-full.svg"

def render(svg, px_w, px_h=None):
    px_h = px_h or px_w
    out = subprocess.run(["rsvg-convert", "-w", str(px_w), "-h", str(px_h), os.path.join(A, svg)], capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(out)).convert("RGBA")

def icon(px):  # square app icon at exact size
    return render(svg_for(px), px)

def save(img, path):
    img.save(path, optimize=True)

# ---- ICO: PNG-compressed entries, one hand-tuned image per size --------------------------------
ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
def write_ico(path):
    blobs = []
    for s in ICO_SIZES:
        b = io.BytesIO(); icon(s).save(b, "PNG", optimize=True); blobs.append(b.getvalue())
    head = struct.pack("<HHH", 0, 1, len(blobs))
    off = 6 + 16 * len(blobs)
    entries = b""
    for s, b in zip(ICO_SIZES, blobs):
        entries += struct.pack("<BBBBHHII", 0 if s >= 256 else s, 0 if s >= 256 else s, 0, 0, 1, 32, len(b), off)
        off += len(b)
    open(path, "wb").write(head + entries + b"".join(blobs))

write_ico(os.path.join(ICONS, "icon.ico"))
for name, px in {"32x32.png": 32, "64x64.png": 64, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512}.items():
    save(icon(px), os.path.join(ICONS, name))
save(icon(512), os.path.join(A, "app-icon-512.png"))
save(icon(256), os.path.join(A, "app-icon-256.png"))
open(os.path.join(ROOT, "public", "favicon.svg"), "w").write(open(os.path.join(A, "icon-full.svg")).read())

# ---- Windows / Microsoft Store assets (scale-100..400, target sizes, unplated forms) ----------------
def square(base, name, scales=(100, 125, 150, 200, 400)):
    for sc in scales:
        px = round(base * sc / 100)
        save(icon(px), os.path.join(STORE, f"{name}.scale-{sc}.png"))

square(44, "Square44x44Logo")
square(71, "Square71x71Logo")
square(150, "Square150x150Logo")
square(310, "Square310x310Logo", (100, 200, 400))
square(50, "StoreLogo")
for ts in (16, 24, 32, 48, 256):
    save(icon(ts), os.path.join(STORE, f"Square44x44Logo.targetsize-{ts}.png"))
    for form in ("altform-unplated", "altform-lightunplated"):
        glyph = render("icon-glyph.svg", ts)
        save(glyph, os.path.join(STORE, f"Square44x44Logo.targetsize-{ts}_{form}.png"))

def banner(w, h, name, icon_frac=0.62):
    """Transparent canvas with the plated icon centred; the tile colour comes from the app manifest."""
    bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sz = int(min(w, h) * icon_frac)
    bg.alpha_composite(icon(sz), ((w - sz) // 2, (h - sz) // 2))
    save(bg, os.path.join(STORE, name))

for sc in (100, 200, 400):
    banner(310 * sc // 100, 150 * sc // 100, f"Wide310x150Logo.scale-{sc}.png", 0.6)
    banner(620 * sc // 100, 300 * sc // 100, f"SplashScreen.scale-{sc}.png", 0.55)
save(icon(300), os.path.join(STORE, "ListingLogo-300x300.png"))
save(icon(1080), os.path.join(STORE, "ListingLogo-1080x1080.png"))
poster = Image.new("RGBA", (720, 1080), (0, 0, 0, 255))
poster.paste(Image.new("RGBA", (720, 1080), (0x0F, 0x6C, 0xBD, 255)))
poster.alpha_composite(render("icon-full.svg", 520), (100, 250))
save(poster, os.path.join(STORE, "ListingPoster-720x1080.png"))

# ---- Installer artwork (NSIS + WiX) ------------------------------------------------------------
def font(size, bold=True):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",):
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def gradient(w, h, vertical=True):
    im = Image.new("RGB", (w, h)); p = im.load()
    for y in range(h):
        for x in range(w):
            t = (y / max(h - 1, 1)) if vertical else (x / max(w - 1, 1))
            p[x, y] = (int(0x2B + (0x08 - 0x2B) * t), int(0x8F + (0x44 - 0x8F) * t), int(0xE6 + (0x86 - 0xE6) * t))
    return im

os.makedirs(os.path.join(T, "installer"), exist_ok=True)
def sidebar(w, h, path):
    im = gradient(w, h).convert("RGBA")
    ic = icon(int(w * 0.62)); im.alpha_composite(ic, ((w - ic.width) // 2, int(h * 0.12)))
    d = ImageDraw.Draw(im)
    f = font(int(w * 0.115)); d.text((w // 2, int(h * 0.12) + ic.height + 26), "Fluent", font=f, fill="white", anchor="ma")
    d.text((w // 2, int(h * 0.12) + ic.height + 26 + int(w * 0.14)), "Converter", font=f, fill="white", anchor="ma")
    im.convert("RGB").save(path, "BMP")
sidebar(164, 314, os.path.join(T, "installer", "nsis-sidebar.bmp"))
def header(w, h, path, text=True):
    im = gradient(w, h, vertical=False).convert("RGBA")
    ic = icon(int(h * 0.72)); im.alpha_composite(ic, (int(h * 0.2), (h - ic.height) // 2))
    if text:
        ImageDraw.Draw(im).text((int(h * 0.2) + ic.width + 12, h // 2), "Fluent Converter", font=font(int(h * 0.36)), fill="white", anchor="lm")
    im.convert("RGB").save(path, "BMP")
header(150, 57, os.path.join(T, "installer", "nsis-header.bmp"), text=False)
header(493, 58, os.path.join(T, "installer", "wix-banner.bmp"))
sidebar(493, 312, os.path.join(T, "installer", "wix-dialog.bmp"))
print("icons generated")
