#!/usr/bin/env python3
"""Generate every icon used by Fluent JSON in the Microsoft Fluent / Windows 11 style:
a layered paper sheet with a folded corner, a soft blue gradient, a glass highlight and a bold { : } glyph.

Outputs: MSIX assets, app icon (PNG / ICO 16-256 px / ICNS), installer + uninstaller icons (ICO) and the NSIS banners.
Sizes up to 48 px use a simplified, bolder artwork so the logo stays crisp in the taskbar, title bar, Explorer and Start menu.

Requires Pillow:  pip install pillow
Run:              python scripts/generate-icons.py
"""
import io, math, os, struct
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'src-tauri', 'icons')
PUB = os.path.join(ROOT, 'public')
STORE = os.path.join(ROOT, 'store')
os.makedirs(OUT, exist_ok=True); os.makedirs(PUB, exist_ok=True); os.makedirs(STORE, exist_ok=True)

S = 1024          # final master size
SS = 2            # supersampling factor
W = S * SS

BLUE = ((76, 194, 255), (0, 120, 212), (0, 78, 140))      # Windows accent light -> base -> dark
GREY = ((190, 196, 204), (118, 128, 140), (70, 78, 90))   # uninstaller

def lerp(c1, c2, t): return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))

def vgrad(box, stops, diag=0.35):
    """Gradient image of size W x W, top-left -> bottom-right, through three colour stops."""
    g = Image.new('RGB', (W, W))
    px = g.load()
    for y in range(0, W, 1):
        for x in range(0, W, 4):
            t = min(1, max(0, (y / W) * (1 - diag) + (x / W) * diag))
            c = lerp(stops[0], stops[1], t * 2) if t < .5 else lerp(stops[1], stops[2], (t - .5) * 2)
            for k in range(4):
                if x + k < W: px[x + k, y] = c
    return g.convert('RGBA')

def rrect_mask(box, r):
    m = Image.new('L', (W, W), 0)
    ImageDraw.Draw(m).rounded_rectangle([v * SS for v in box], radius=r * SS, fill=255)
    return m

def sheet_mask(box, r, fold):
    """Rounded sheet with the top-right corner cut for the fold."""
    x0, y0, x1, y1 = box
    m = rrect_mask(box, r)
    cut = Image.new('L', (W, W), 0)
    d = ImageDraw.Draw(cut)
    d.polygon([((x1 - fold) * SS, (y0 - 4) * SS), ((x1 + 4) * SS, (y0 - 4) * SS), ((x1 + 4) * SS, (y0 + fold) * SS)], fill=255)
    return ImageChops.subtract(m, cut)

def shadow_of(mask, blur, dy, alpha, color=(0, 30, 70)):
    sh = Image.new('RGBA', (W, W), color + (0,))
    a = mask.filter(ImageFilter.GaussianBlur(blur * SS)).point(lambda v: int(v * alpha))
    sh.putalpha(ImageChops.offset(a, 0, dy * SS))
    return sh

def bez(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in [i / n for i in range(n + 1)]]

def brace_points(cx, cy, h, w, mirror=False):
    """One curly brace centred on (cx, cy), height h, depth w."""
    top, bot, mid = cy - h / 2, cy + h / 2, cy
    x = cx - w / 2
    seg = []
    seg += bez((cx + w / 2, top), (x, top), (x, top + h * .17))
    seg += [(x, top + h * .17), (x, mid - h * .1)]
    seg += bez((x, mid - h * .1), (x, mid - h * .02), (x - w * .55, mid))
    seg += bez((x - w * .55, mid), (x, mid + h * .02), (x, mid + h * .1))
    seg += [(x, mid + h * .1), (x, bot - h * .17)]
    seg += bez((x, bot - h * .17), (x, bot), (cx + w / 2, bot))
    if mirror:
        seg = [(2 * cx - px, py) for px, py in seg]
    return seg

def stroke(draw, pts, width, fill):
    k = SS; r = width * k / 2
    for x, y in pts:
        draw.ellipse([x * k - r, y * k - r, x * k + r, y * k + r], fill=fill)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        draw.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=fill, width=int(width * k))

def glyph(color, cx=470, cy=600, simple=False):
    layer = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    gap, h, bw, sw, dr, dd = (118, 430, 118, 92, 40, 66) if simple else (120, 330, 100, 56, 28, 52)
    for mirror, off in ((False, -gap), (True, gap)):
        stroke(d, brace_points(cx + off + (-40 if not mirror else 40), cy, h, bw, mirror), sw, color)
    for dy in (-dd, dd):
        r = dr * SS
        d.ellipse([cx * SS - r, (cy + dy) * SS - r, cx * SS + r, (cy + dy) * SS + r], fill=color)
    return layer

def tile(stops, simple=False):
    """simple=True is the hand-tuned variant for 16-48 px: no back sheet, bigger sheet, bolder glyph. No outer drop shadow anywhere (it shows as a dark border on dark backgrounds)."""
    img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    if not simple:
        # back sheet: translucent "glass" layer (Mica / Acrylic reference)
        back_box = (136, 150, 700, 860)
        bm = sheet_mask(back_box, 76, 120)
        back = Image.new('RGBA', (W, W), (255, 255, 255, 0))
        g = vgrad(None, ((255, 255, 255), (214, 238, 255), (170, 214, 250)), .1)
        back = Image.composite(g, back, bm)
        back.putalpha(bm.point(lambda v: int(v * .78)))
        img = Image.alpha_composite(img, back)
    # front sheet
    box = (150, 48, 874, 976) if simple else (236, 112, 884, 912)
    fm = sheet_mask(box, 96 if simple else 84, 200 if simple else 170)
    body = Image.composite(vgrad(box, stops, .45), Image.new('RGBA', (W, W), (0, 0, 0, 0)), fm)
    img = Image.alpha_composite(img, body)
    # folded corner
    x1, y0, fold = box[2], box[1], 200 if simple else 170
    fold_poly = [((x1 - fold) * SS, y0 * SS), ((x1 - fold) * SS, (y0 + fold - 34) * SS), ((x1 - fold + 34) * SS, (y0 + fold) * SS), (x1 * SS, (y0 + fold) * SS)]
    fm2 = Image.new('L', (W, W), 0)
    ImageDraw.Draw(fm2).polygon(fold_poly, fill=255)
    fm2 = ImageChops.multiply(fm2.filter(ImageFilter.GaussianBlur(3 * SS)), rrect_mask(box, 96 if simple else 84))
    fm2 = fm2.point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.GaussianBlur(1.2 * SS))
    fold_img = Image.composite(vgrad(box, ((190, 232, 255), (110, 190, 245), (60, 150, 225)), .6), Image.new('RGBA', (W, W), (0, 0, 0, 0)), fm2)
    if not simple:
        img = Image.alpha_composite(img, shadow_of(fm2, 8, 6, .35))
    img = Image.alpha_composite(img, fold_img)
    # glass highlight along the top-left edge
    edge = ImageChops.subtract(fm, fm.filter(ImageFilter.MinFilter(9 * SS + 1)).filter(ImageFilter.GaussianBlur(1)))
    hl = Image.new('RGBA', (W, W), (255, 255, 255, 0))
    top_fade = Image.linear_gradient('L').resize((W, W)).transpose(Image.FLIP_TOP_BOTTOM).point(lambda v: int(v * .75))
    hl.putalpha(ImageChops.multiply(edge, top_fade))
    img = Image.alpha_composite(img, hl)
    # soft inner light
    glow = Image.new('RGBA', (W, W), (255, 255, 255, 0))
    gm = Image.new('L', (W, W), 0)
    ImageDraw.Draw(gm).ellipse([box[0] * SS - 200 * SS, (box[1] - 360) * SS, (box[2] - 60) * SS, (box[1] + 380) * SS], fill=50)
    glow.putalpha(ImageChops.multiply(gm.filter(ImageFilter.GaussianBlur(60 * SS)), fm))
    img = Image.alpha_composite(img, glow)
    # glyph with a soft shadow
    gl = glyph((255, 255, 255, 255), cx=520 if simple else 572, cy=560 if simple else 620, simple=simple)
    if not simple:
        sh = gl.filter(ImageFilter.GaussianBlur(10 * SS))
        sh = Image.merge('RGBA', (sh.split()[0].point(lambda v: 0), sh.split()[1].point(lambda v: 30), sh.split()[2].point(lambda v: 70), sh.split()[3].point(lambda v: int(v * .4))))
        img = Image.alpha_composite(img, ImageChops.offset(sh, 0, 10 * SS))
    img = Image.alpha_composite(img, gl)
    return img.resize((S, S), Image.LANCZOS)

def badge(img, kind):
    big = img.resize((W, W), Image.LANCZOS)
    r = 190 * SS; cx, cy = 770 * SS, 770 * SS
    sh = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([cx - r, cy - r + 12 * SS, cx + r, cy + r + 12 * SS], fill=(0, 30, 70, 70))
    big = Image.alpha_composite(big, sh.filter(ImageFilter.GaussianBlur(14 * SS)))
    d = ImageDraw.Draw(big)
    fill, ink = ((255, 255, 255, 255), (0, 95, 184, 255)) if kind == 'download' else ((32, 32, 32, 255), (255, 255, 255, 255))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill)
    w = 44 * SS
    def line(a, b):
        d.line([a[0] * SS, a[1] * SS, b[0] * SS, b[1] * SS], fill=ink, width=w)
        for p in (a, b):
            d.ellipse([p[0] * SS - w / 2, p[1] * SS - w / 2, p[0] * SS + w / 2, p[1] * SS + w / 2], fill=ink)
    c = (cx / SS, cy / SS)
    if kind == 'download':
        line((c[0], c[1] - 90), (c[0], c[1] + 50)); line((c[0] - 66, c[1] - 10), (c[0], c[1] + 58)); line((c[0] + 66, c[1] - 10), (c[0], c[1] + 58))
        line((c[0] - 88, c[1] + 104), (c[0] + 88, c[1] + 104))
    else:
        line((c[0] - 74, c[1] - 74), (c[0] + 74, c[1] + 74)); line((c[0] + 74, c[1] - 74), (c[0] - 74, c[1] + 74))
    return big.resize((S, S), Image.LANCZOS)

app = tile(BLUE); app_s = tile(BLUE, True)
installer = badge(tile(BLUE), 'download'); installer_s = badge(tile(BLUE, True), 'download')
uninstaller = badge(tile(GREY), 'remove'); uninstaller_s = badge(tile(GREY, True), 'remove')

import numpy as np

def tight(img, pad=0.06):
    """Crop to the visible artwork and pad to a square, so the icon fills its canvas on a transparent background."""
    a = img.split()[3].point(lambda v: 255 if v > 24 else 0)
    x0, y0, x1, y1 = a.getbbox()
    side = int(max(x1 - x0, y1 - y0) * (1 + 2 * pad))
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(img, (side // 2 - cx, side // 2 - cy))
    return sq

def clean_rgba(im):
    """Give fully transparent pixels the artwork colour instead of black, so Windows never scales a dark fringe into the edge."""
    arr = np.array(im.convert('RGBA'))
    solid = arr[..., 3] > 200
    if solid.any():
        mean = arr[solid][:, :3].mean(axis=0).astype('uint8')
        arr[arr[..., 3] <= 2, :3] = mean
    return Image.fromarray(arr, 'RGBA')

def save_png(img, name, size, folder=OUT):
    clean_rgba(img.resize((size, size), Image.LANCZOS)).save(os.path.join(folder, name))

# PNGs: the 32 px icon uses the simplified artwork, everything larger uses the full one.
save_png(app_s, '32x32.png', 32)
for name, size in [('128x128.png', 128), ('128x128@2x.png', 256), ('icon.png', 512)]:
    save_png(app, name, size)
save_png(app, 'icon.png', 512, PUB)

ICO_SIZES = (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256)

def write_ico(path, full, small, sizes=ICO_SIZES):
    """Multi-size ICO. Every entry is PNG compressed (what Tauri's own generator writes). The 96 px entry is the Explorer
    "Large icons" size, 48 px is "Medium", 256 px is "Extra large". Up to 48 px the simplified artwork is used."""
    full, small = tight(full, 0.03), tight(small, 0.02)
    blobs = []
    for sz in sizes:
        im = clean_rgba((small if sz <= 48 else full).resize((sz, sz), Image.LANCZOS))
        buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True); blobs.append((sz, buf.getvalue()))
    head = struct.pack('<HHH', 0, 1, len(blobs)); off = 6 + 16 * len(blobs); table = b''
    for sz, b in blobs:
        table += struct.pack('<BBBBHHII', sz % 256, sz % 256, 0, 0, 1, 32, len(b), off); off += len(b)
    with open(path, 'wb') as f:
        f.write(head + table + b''.join(b for _, b in blobs))

write_ico(os.path.join(OUT, 'icon.ico'), app, app_s)
write_ico(os.path.join(OUT, 'installer.ico'), installer, installer_s)
write_ico(os.path.join(OUT, 'uninstaller.ico'), uninstaller, uninstaller_s)
app.save(os.path.join(OUT, 'icon.icns'))


# ---- Microsoft Store listing art (Partner Center > Store logos) -------------------------------------------------
# 1:1 app tile icons (300 / 150 / 71, transparent background), 1:1 box art (1080 / 2160), 9:16 poster art (720x1080 / 1440x2160).
for size, src, name in [(300, app, 'AppTile-300.png'), (150, app, 'AppTile-150.png'), (71, app_s, 'AppTile-71.png')]:
    clean_rgba(tight(src).resize((size, size), Image.LANCZOS)).save(os.path.join(STORE, name))

def backdrop(w, h):
    """Fluent blue backdrop: diagonal gradient with a soft light bloom, no transparency."""
    y, x = np.mgrid[0:h, 0:w].astype('float32')
    t = np.clip((x / w * 0.35 + y / h * 0.65), 0, 1)[..., None]
    top, bot = np.array([0, 128, 224], 'float32'), np.array([0, 44, 104], 'float32')
    px = top + (bot - top) * t
    glow = np.exp(-(((x - w * 0.2) / (w * 0.7)) ** 2 + ((y - h * 0.12) / (h * 0.5)) ** 2))[..., None]
    px = px + (np.array([120, 200, 255], 'float32') - px) * glow * 0.35
    return Image.fromarray(np.clip(px, 0, 255).astype('uint8'), 'RGB').convert('RGBA')

def find_font(size, weight='SemiBold'):
    for path in (f'/usr/share/fonts/opentype/inter/Inter-{weight}.otf', 'C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/segoeui.ttf',
                 '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return None

def center_text(img, text, cy, size, fill, weight='SemiBold'):
    f = find_font(size, weight)
    if f is None:
        return
    d = ImageDraw.Draw(img)
    w = d.textlength(text, font=f)
    d.text(((img.width - w) / 2, cy - size / 2), text, font=f, fill=fill)

def box_art(n):
    img = backdrop(n, n)
    ic = int(n * 0.62)
    img.alpha_composite(tight(app, 0.02).resize((ic, ic), Image.LANCZOS), ((n - ic) // 2, (n - ic) // 2))
    img.convert('RGB').save(os.path.join(STORE, f'BoxArt-{n}.png'))

def poster(w):
    h = w * 3 // 2
    img = backdrop(w, h)
    ic = int(w * 0.64)
    img.alpha_composite(tight(app, 0.02).resize((ic, ic), Image.LANCZOS), ((w - ic) // 2, int(h * 0.2)))
    center_text(img, 'Fluent JSON', int(h * 0.67), int(w * 0.105), (255, 255, 255, 255))
    center_text(img, 'A fast JSON editor for Windows', int(h * 0.725), int(w * 0.044), (255, 255, 255, 215), 'Regular')
    img.convert('RGB').save(os.path.join(STORE, f'Poster-{w}x{h}.png'))

for n in (1080, 2160): box_art(n)
for w in (720, 1440): poster(w)


# ---- MSIX assets (msix/assets) ---------------------------------------------------------------------------------
# Scale variants sit on the accent-coloured tile plate; the targetsize / altform-unplated variants are what the taskbar,
# Start list and Explorer use, so they are full bleed on a transparent background. FileIcon.* is the file-type icon.
MSIX = os.path.join(ROOT, 'msix', 'assets')
os.makedirs(MSIX, exist_ok=True)
for old in os.listdir(MSIX):
    os.remove(os.path.join(MSIX, old))

def fit(size, pad, src):
    inner = max(1, int(round(size * (1 - 2 * pad))))
    art = tight(src, 0.0).resize((inner, inner), Image.LANCZOS)
    c = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    c.alpha_composite(art, ((size - inner) // 2, (size - inner) // 2))
    return c

def put(name, img):
    clean_rgba(img).save(os.path.join(MSIX, name))

def pick(px):
    return app if px >= 48 else app_s

for sc, px in {100: 44, 125: 55, 150: 66, 200: 88, 400: 176}.items():
    put(f'Square44x44Logo.scale-{sc}.png', fit(px, .08, pick(px)))
for t in (16, 24, 32, 48, 256):
    for alt in ('', '_altform-unplated', '_altform-lightunplated'):
        put(f'Square44x44Logo.targetsize-{t}{alt}.png', fit(t, 0 if t < 48 else .02, pick(t)))
for sc, px in {100: 150, 125: 188, 150: 225, 200: 300, 400: 600}.items():
    put(f'Square150x150Logo.scale-{sc}.png', fit(px, .18, app))
for sc, px in {100: 50, 125: 63, 150: 75, 200: 100, 400: 200}.items():
    put(f'StoreLogo.scale-{sc}.png', fit(px, .06, pick(px)))
for t in (16, 24, 32, 48, 256):
    put(f'FileIcon.targetsize-{t}.png', fit(t, 0 if t < 48 else .02, pick(t)))
# plain names, used when resources.pri cannot be built
put('Square44x44Logo.png', fit(44, .08, app_s)); put('Square150x150Logo.png', fit(150, .18, app))
put('StoreLogo.png', fit(50, .06, app_s)); put('FileIcon.png', fit(256, .02, app))

# ---- NSIS banners (24-bit BMP, exact sizes required by the installer) ----
def font(size):
    for f in ['C:/Windows/Fonts/segoeuib.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Helvetica.ttc']:
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def sidebar(stops, logo_tile, label):
    Wd, H = 164, 314
    bg = Image.new('RGB', (Wd, H))
    px = bg.load()
    for y in range(H):
        for x in range(Wd):
            px[x, y] = lerp(stops[0], stops[2], y / H * .8 + x / Wd * .2)
    big = logo_tile.resize((300, 300), Image.LANCZOS)
    ghost = big.copy(); ghost.putalpha(ghost.split()[3].point(lambda v: int(v * .14)))
    bg.paste(ghost, (-84, 130), ghost)
    logo = logo_tile.resize((84, 84), Image.LANCZOS)
    bg.paste(logo, (40, 44), logo)
    d = ImageDraw.Draw(bg); f = font(18)
    for i, line in enumerate(label):
        tw = d.textlength(line, font=f); d.text(((Wd - tw) / 2, 150 + i * 24), line, font=f, fill='white')
    return bg

def header(logo_tile, accent):
    Wd, H = 150, 57
    bg = Image.new('RGB', (Wd, H), (243, 243, 243))
    ImageDraw.Draw(bg).rectangle([0, H - 3, Wd, H], fill=accent)
    logo = logo_tile.resize((44, 44), Image.LANCZOS)
    bg.paste(logo, (Wd - 52, 5), logo)
    return bg

sidebar(BLUE, app, ['Fluent', 'JSON']).save(os.path.join(OUT, 'nsis-sidebar.bmp'))
header(app, BLUE[1]).save(os.path.join(OUT, 'nsis-header.bmp'))
header(uninstaller, GREY[1]).save(os.path.join(OUT, 'nsis-uninstaller-header.bmp'))
print('icons written to', os.path.normpath(OUT))
