#!/usr/bin/env python3
"""Generates every Fluent Capture icon from code (Pillow + numpy).

Each size is drawn separately (small sizes use a simplified, bolder glyph) instead of
down-scaling one big bitmap, so the icon stays crisp in Explorer's small/medium/large/extra
large views, the taskbar, Start, the NSIS installer and the Microsoft Store.

    python scripts/make-icons.py
"""
import io, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
ICONS = os.path.join(ROOT, "src-tauri", "icons")
SS = 4  # supersampling


def gradient(n):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / (n - 1)
    t = np.clip(0.62 * y + 0.38 * x, 0, 1)[..., None]
    top, bot = np.array([62, 168, 255], np.float32), np.array([8, 88, 208], np.float32)
    rgb = top * (1 - t) + bot * t
    return Image.fromarray(np.concatenate([rgb, np.full((n, n, 1), 255, np.float32)], -1).astype(np.uint8), "RGBA")


def render(size, margin=0.055):
    n = size * SS
    small = size <= 32
    mid = size <= 64
    m = margin * n
    box = (m, m, n - m, n - m)
    radius = 0.225 * (n - 2 * m)
    mask = Image.new("L", (n, n), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=radius, fill=255)
    out = Image.new("RGBA", (n, n), (0, 0, 0, 0))

    if size >= 40:  # soft shadow under the plate
        sh = Image.new("L", (n, n), 0)
        ImageDraw.Draw(sh).rounded_rectangle((m, m + 0.018 * n, n - m, n - m + 0.018 * n), radius=radius, fill=255)
        sh = sh.filter(ImageFilter.GaussianBlur(0.022 * n)).point(lambda v: int(v * 0.22))
        out.paste(Image.new("RGBA", (n, n), (0, 30, 80, 255)), (0, 0), sh)

    plate = gradient(n)
    if size >= 40:  # top gloss
        g = Image.new("L", (n, n), 0)
        ImageDraw.Draw(g).ellipse((-0.25 * n, -0.62 * n, 1.25 * n, 0.50 * n), fill=255)
        g = g.filter(ImageFilter.GaussianBlur(0.02 * n)).point(lambda v: int(v * 0.17))
        plate.paste(Image.new("RGBA", (n, n), (255, 255, 255, 255)), (0, 0), g)
    out.paste(plate, (0, 0), mask)

    if size >= 40:  # hairline inner highlight
        edge = Image.new("L", (n, n), 0)
        d = ImageDraw.Draw(edge)
        d.rounded_rectangle(box, radius=radius, outline=255, width=max(1, int(0.008 * n)))
        out.paste(Image.new("RGBA", (n, n), (255, 255, 255, 255)), (0, 0), edge.point(lambda v: int(v * 0.30)))

    # glyph: viewfinder corners + lens
    span = n - 2 * m
    c = n / 2
    g_half = 0.285 * span
    length = (0.19 if not small else 0.22) * span
    th = (0.075 if size > 48 else 0.10 if size > 24 else 0.12) * span
    glyph = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(glyph)
    r = th / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = c + sx * g_half, c + sy * g_half
            # arms start r beyond the corner so both round caps form one clean rounded corner
            x0, x1 = sorted((cx + sx * r, cx - sx * length))
            d.rounded_rectangle((x0, cy - r, x1, cy + r), radius=r, fill=255)
            y0, y1 = sorted((cy + sy * r, cy - sy * length))
            d.rounded_rectangle((cx - r, y0, cx + r, y1), radius=r, fill=255)
    lens = (0.105 if size > 24 else 0.13) * span
    d.ellipse((c - lens, c - lens, c + lens, c + lens), fill=255)
    if size >= 64:
        ring = 0.20 * span
        d.ellipse((c - ring, c - ring, c + ring, c + ring), outline=255, width=max(2, int(0.028 * span)))
        d.ellipse((c - lens * 1.0, c - lens * 1.0, c + lens, c + lens), fill=255)
    if size >= 48:
        sh = glyph.filter(ImageFilter.GaussianBlur(0.012 * n)).point(lambda v: int(v * 0.30))
        shadow = Image.new("L", (n, n), 0)
        shadow.paste(sh, (0, int(0.008 * n)))
        out.paste(Image.new("RGBA", (n, n), (0, 40, 110, 255)), (0, 0), shadow)
    out.paste(Image.new("RGBA", (n, n), (255, 255, 255, 255)), (0, 0), glyph)
    return out.resize((size, size), Image.LANCZOS)


def dib_entry(img):
    w, h = img.size
    px = img.convert("RGBA")
    bgra = bytearray()
    data = px.tobytes()
    for row in range(h - 1, -1, -1):
        for col in range(w):
            r, g, b, a = data[(row * w + col) * 4:(row * w + col) * 4 + 4]
            bgra += bytes((b, g, r, a))
    mask_row = ((w + 31) // 32) * 4
    header = struct.pack("<IiiHHIIiiII", 40, w, h * 2, 1, 32, 0, len(bgra), 0, 0, 0, 0)
    return header + bytes(bgra) + bytes(mask_row * h)


def write_ico(path, sizes):
    entries = []
    for s in sizes:
        img = render(s)
        if s >= 64:
            b = io.BytesIO(); img.save(b, "PNG", optimize=True); entries.append((s, b.getvalue()))
        else:
            entries.append((s, dib_entry(img)))
    out = bytearray(struct.pack("<HHH", 0, 1, len(entries)))
    off = 6 + 16 * len(entries)
    for s, data in entries:
        out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(data), off)
        off += len(data)
    for _, data in entries:
        out += data
    open(path, "wb").write(out)


def save(name, size, margin=0.055, folder=ICONS):
    render(size, margin).save(os.path.join(folder, name), optimize=True)


os.makedirs(ICONS, exist_ok=True)
write_ico(os.path.join(ICONS, "icon.ico"), [16, 20, 24, 32, 40, 48, 64, 96, 128, 256])
for name, s in [("32x32.png", 32), ("64x64.png", 64), ("128x128.png", 128), ("128x128@2x.png", 256), ("icon.png", 512)]:
    save(name, s)
# Microsoft Store / Start tiles: a little more breathing room around the plate
for s in (30, 44, 71, 89, 107, 142, 150, 284, 310):
    save(f"Square{s}x{s}Logo.png", s, 0.09)
save("StoreLogo.png", 50, 0.07)
for s in (16, 24, 32, 48, 256):  # Windows "targetsize" assets, unplated
    save(f"Square44x44Logo.targetsize-{s}.png", s, 0.03)
os.makedirs(os.path.join(ROOT, "public"), exist_ok=True)
save("logo.png", 256, 0.04, os.path.join(ROOT, "public"))
save("logo.png", 512, 0.04, os.path.join(ROOT, "assets"))

# ---- NSIS installer artwork (BMP, 24-bit) --------------------------------------------
nsis = os.path.join(ICONS, "nsis")
os.makedirs(nsis, exist_ok=True)
side = Image.new("RGB", (164, 314))
grad = np.zeros((314, 164, 3), np.float32)
t = np.linspace(0, 1, 314)[:, None, None]
grad[:] = np.array([20, 120, 235], np.float32) * (1 - t) + np.array([6, 52, 140], np.float32) * t
side = Image.fromarray(grad.astype(np.uint8))
logo = render(96, 0.02)
side.paste(logo, (34, 40), logo)
side.save(os.path.join(nsis, "sidebar.bmp"))
head = Image.new("RGB", (150, 57), (255, 255, 255))
hl = render(44, 0.02)
head.paste(hl, (98, 6), hl)
head.save(os.path.join(nsis, "header.bmp"))
print("icons written")
