"""
Generates every icon of Material Music (app, setup, uninstall, installer artwork) in Material 3 Expressive style:
the whole icon is a 8-lobe "cookie" (an Expressive shape) in vivid pink, with a bold rounded music note and a wavy line.
The pinks are the tones of the Material 3 pink tonal palette (hue 8, from the seed #E91E63):
  tone 30 #900038 · 40 #BC004B · 50 #E61A61 · 60 #FF4E7C · 80 #FFB2BE · 90 #FFD9DE · 95 #FFECEE

    pip install pillow
    python scripts/generate-icons.py          # or: npm run icons

Outputs
  src-tauri/icons/   icon.ico (16-256) · icon.png (512) · 32x32 · 64x64 · 128x128 · 128x128@2x · 256x256
                     Square*Logo.png + StoreLogo.png (Windows tile sizes)
                     setup.ico (installer, download badge) · uninstall.ico (uninstaller, trash badge)
                     installer-header.bmp (150x57) · installer-sidebar.bmp (164x314)
  public/icon.png    256 px logo used inside the app
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ICONS = os.path.join(ROOT, 'src-tauri', 'icons')
PUBLIC = os.path.join(ROOT, 'public')
os.makedirs(ICONS, exist_ok=True)
os.makedirs(PUBLIC, exist_ok=True)

BRAND = (0xE6, 0x1A, 0x61)   # tone 50  #E61A61
TOP = (0xFF, 0x4E, 0x7C)     # tone 60  #FF4E7C, top-left of the gradient
BOTTOM = (0xBC, 0x00, 0x4B)  # tone 40  #BC004B, bottom-right
DEEP = (0x90, 0x00, 0x38)    # tone 30  #900038, the note
CONTAINER = (0xFF, 0xD9, 0xDE)  # tone 90 #FFD9DE, the cookie
SOFT = (0xFF, 0xB2, 0xBE)    # tone 80  #FFB2BE, sparkle
BIG = 1024                   # everything is drawn at 1024 px and down-sampled for crisp edges


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def squircle_mask(size, margin_ratio=0.035, n=5.0):
    """Super-ellipse ("squircle") close to the Windows 11 / Material rounded-square icon shape"""
    m = Image.new('L', (size, size), 0)
    px = m.load()
    r = size * (0.5 - margin_ratio)
    c = size / 2
    for y in range(size):
        dy = abs(y + 0.5 - c) / r
        if dy > 1:
            continue
        # solve |dx|^n + |dy|^n <= 1
        lim = (1 - dy ** n) ** (1 / n)
        x0 = int(c - lim * r)
        x1 = int(c + lim * r)
        for x in range(max(0, x0), min(size, x1 + 1)):
            px[x, y] = 255
    return m


def gradient(size):
    g = Image.new('RGB', (size, size), BRAND)
    px = g.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            # TOP -> BRAND (at 45%) -> BOTTOM
            col = lerp(TOP, BRAND, t / 0.45) if t < 0.45 else lerp(BRAND, BOTTOM, (t - 0.45) / 0.55)
            px[x, y] = col
    return g


def cookie_mask(size, radius_ratio=0.39, lobes=12, depth=0.036):
    """Scalloped 'cookie' (one of the Material 3 Expressive shapes): a circle with soft, evenly spaced bumps"""
    big = size * 3
    m = Image.new('L', (big, big), 0)
    c = big / 2
    R = radius_ratio * big
    pts = []
    for i in range(1440):
        t = i / 1440 * math.tau
        rr = R * (1 - depth + depth * math.cos(lobes * t))
        pts.append((c + rr * math.cos(t), c + rr * math.sin(t)))
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m.resize((size, size), Image.LANCZOS)


def sparkle(size, cx, cy, r):
    """Four-point rounded star, an Expressive accent"""
    m = Image.new('L', (size * 2, size * 2), 0)
    pts = []
    for i in range(240):
        t = i / 240 * math.tau
        k = abs(math.cos(2 * t)) ** 1.6  # pinches into 4 points
        rr = r * 2 * (0.2 + 0.8 * k)
        pts.append((cx * 2 + rr * math.cos(t), cy * 2 + rr * math.sin(t)))
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m.resize((size, size), Image.LANCZOS)


def note_glyph(size, k=1.0):
    """Bold beamed double music note with fully rounded joins, scaled by k around the centre"""
    s = size
    layer = Image.new('L', (s, s), 0)
    d = ImageDraw.Draw(layer)

    def P(x, y):
        return (0.5 + (x - 0.5) * k) * s, (0.5 + (y - 0.5) * k + 0.012) * s

    stem_w = s * 0.074 * k

    def head(x, y, rx, ry, ang):
        cx, cy = P(x, y)
        e = Image.new('L', (s, s), 0)
        ImageDraw.Draw(e).ellipse((cx - rx * s * k, cy - ry * s * k, cx + rx * s * k, cy + ry * s * k), fill=255)
        e = e.rotate(ang, center=(cx, cy), resample=Image.BICUBIC)
        layer.paste(255, (0, 0), e)

    head(0.372, 0.665, 0.098, 0.078, 22)
    head(0.62, 0.615, 0.098, 0.078, 22)
    lx, _ = P(0.405, 0)
    rx_, _ = P(0.653, 0)
    d.rounded_rectangle((lx - stem_w / 2, P(0, 0.355)[1], lx + stem_w / 2, P(0, 0.665)[1]), radius=stem_w / 2, fill=255)
    d.rounded_rectangle((rx_ - stem_w / 2, P(0, 0.305)[1], rx_ + stem_w / 2, P(0, 0.615)[1]), radius=stem_w / 2, fill=255)
    beam = [(lx - stem_w / 2, P(0, 0.325)[1]), (rx_ + stem_w / 2, P(0, 0.272)[1]), (rx_ + stem_w / 2, P(0, 0.372)[1]), (lx - stem_w / 2, P(0, 0.425)[1])]
    d.polygon(beam, fill=255)
    # round the beam ends a little so nothing looks sharp
    for x, y in ((lx, P(0, 0.375)[1]), (rx_, P(0, 0.322)[1])):
        d.ellipse((x - stem_w / 2, y - s * 0.052 * k, x + stem_w / 2, y + s * 0.052 * k), fill=255)
    return layer


def wave_line(size, y=0.80, amp=0.028, waves=2.5, width=0.05, x0=0.2, x1=0.8):
    """A thick, round-capped sine line: the 'wavy' progress indicator of Material 3 Expressive, the app's signature"""
    big = size * 3
    m = Image.new('L', (big, big), 0)
    d = ImageDraw.Draw(m)
    r = width * big / 2
    n = 900
    for i in range(n + 1):
        u = i / n
        x = (x0 + (x1 - x0) * u) * big
        yy = (y + amp * math.sin(u * waves * math.tau)) * big
        d.ellipse((x - r, yy - r, x + r, yy + r), fill=255)
    return m.resize((size, size), Image.LANCZOS)


def base_icon(size=BIG):
    """Material 3 Expressive app icon: the whole icon is the 8-lobe 'cookie' shape, with a bold note and a wavy line"""
    mask = cookie_mask(size, radius_ratio=0.485, lobes=8, depth=0.032)
    img = gradient(size).convert('RGBA')
    img.putalpha(mask)

    # soft light from the top for depth
    hi = Image.new('L', (size, size), 0)
    ImageDraw.Draw(hi).ellipse((-size * 0.2, -size * 0.8, size * 1.2, size * 0.42), fill=40)
    hi = hi.filter(ImageFilter.GaussianBlur(size * 0.06))
    hi_rgba = Image.new('RGBA', (size, size), (255, 255, 255, 0))
    hi_rgba.putalpha(Image.composite(hi, Image.new('L', (size, size), 0), mask))
    img = Image.alpha_composite(img, hi_rgba)

    # the note (light container tone) with a soft shadow, lifted a little above the centre
    glyph = note_glyph(size, k=1.12)
    shifted = Image.new('L', (size, size), 0)
    shifted.paste(glyph, (0, -int(size * 0.045)))
    sh = Image.new('RGBA', (size, size), (90, 0, 30, 0))
    sh.putalpha(shifted.filter(ImageFilter.GaussianBlur(size * 0.012)).point(lambda v: int(v * 0.35)))
    sh_moved = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    sh_moved.paste(sh, (0, int(size * 0.014)))
    img = Image.alpha_composite(img, sh_moved)
    ink = Image.new('RGBA', (size, size), CONTAINER + (0,))
    ink.putalpha(shifted)
    img = Image.alpha_composite(img, ink)

    # the wave
    wv = Image.new('RGBA', (size, size), SOFT + (0,))
    wv.putalpha(wave_line(size))
    return Image.alpha_composite(img, wv)


def badge(img, kind):
    """Small round badge (bottom-right) so setup / uninstall icons are recognisable"""
    size = img.size[0]
    r = size * 0.19
    cx, cy = size * 0.77, size * 0.77
    b = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    d.ellipse((cx - r - size * 0.018, cy - r - size * 0.018, cx + r + size * 0.018, cy + r + size * 0.018), fill=(255, 255, 255, 255))
    fill = (0x40, 0x00, 0x14, 255) if kind == 'uninstall' else (0x66, 0x00, 0x25, 255)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)
    w = size * 0.034
    white = (255, 255, 255, 255)
    if kind == 'setup':  # arrow pointing down into a tray
        d.line((cx, cy - r * 0.50, cx, cy + r * 0.18), fill=white, width=int(w))
        d.line((cx - r * 0.36, cy - r * 0.16, cx, cy + r * 0.2), fill=white, width=int(w))
        d.line((cx + r * 0.36, cy - r * 0.16, cx, cy + r * 0.2), fill=white, width=int(w))
        d.line((cx - r * 0.48, cy + r * 0.52, cx + r * 0.48, cy + r * 0.52), fill=white, width=int(w))
        for x, y in ((cx, cy - r * 0.5), (cx - r * 0.48, cy + r * 0.52), (cx + r * 0.48, cy + r * 0.52)):
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=white)
    else:  # trash can
        d.line((cx - r * 0.5, cy - r * 0.34, cx + r * 0.5, cy - r * 0.34), fill=white, width=int(w))
        d.line((cx - r * 0.18, cy - r * 0.34, cx - r * 0.18, cy - r * 0.56), fill=white, width=int(w))
        d.line((cx + r * 0.18, cy - r * 0.34, cx + r * 0.18, cy - r * 0.56), fill=white, width=int(w))
        d.line((cx - r * 0.18, cy - r * 0.56, cx + r * 0.18, cy - r * 0.56), fill=white, width=int(w))
        d.polygon([(cx - r * 0.38, cy - r * 0.22), (cx + r * 0.38, cy - r * 0.22), (cx + r * 0.3, cy + r * 0.56), (cx - r * 0.3, cy + r * 0.56)], outline=white, width=int(w))
        d.line((cx - r * 0.08, cy - r * 0.04, cx - r * 0.08, cy + r * 0.38), fill=white, width=int(w * 0.8))
        d.line((cx + r * 0.08, cy - r * 0.04, cx + r * 0.08, cy + r * 0.38), fill=white, width=int(w * 0.8))
    return Image.alpha_composite(img, b)


def resized(img, px):
    return img.resize((px, px), Image.LANCZOS)


def save_ico(img, path, sizes):
    # Pillow writes PNG-compressed frames for every requested size
    img.save(path, format='ICO', sizes=[(s, s) for s in sizes])


ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

app = base_icon()
setup = badge(app.copy(), 'setup')
uninstall = badge(app.copy(), 'uninstall')

# --- app icon
for name, px in (('32x32.png', 32), ('64x64.png', 64), ('128x128.png', 128), ('128x128@2x.png', 256), ('256x256.png', 256), ('icon.png', 512)):
    resized(app, px).save(os.path.join(ICONS, name))
save_ico(app, os.path.join(ICONS, 'icon.ico'), ICO_SIZES)
# Windows tile / store sizes
for name, px in (('Square30x30Logo.png', 30), ('Square44x44Logo.png', 44), ('Square71x71Logo.png', 71), ('Square89x89Logo.png', 89), ('Square107x107Logo.png', 107),
                 ('Square142x142Logo.png', 142), ('Square150x150Logo.png', 150), ('Square284x284Logo.png', 284), ('Square310x310Logo.png', 310), ('StoreLogo.png', 50)):
    resized(app, px).save(os.path.join(ICONS, name))
resized(app, 256).save(os.path.join(PUBLIC, 'icon.png'))
resized(app, 512).save(os.path.join(PUBLIC, 'icon-512.png'))

# --- setup / uninstall icons
save_ico(setup, os.path.join(ICONS, 'setup.ico'), ICO_SIZES)
save_ico(uninstall, os.path.join(ICONS, 'uninstall.ico'), ICO_SIZES)
resized(setup, 256).save(os.path.join(ICONS, 'setup.png'))
resized(uninstall, 256).save(os.path.join(ICONS, 'uninstall.png'))


# --- NSIS artwork (BMP, 24-bit)
def pink_bg(w, h, diagonal=True):
    g = Image.new('RGB', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = (x / max(1, w - 1) * 0.35 + y / max(1, h - 1) * 0.65) if diagonal else y / max(1, h - 1)
            px[x, y] = lerp(TOP, BRAND, t / 0.5) if t < 0.5 else lerp(BRAND, BOTTOM, (t - 0.5) / 0.5)
    return g


def circles(img, seed_points):
    ov = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for cx, cy, r, a in seed_points:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255, a))
    return Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')


side = circles(pink_bg(164, 314), [(150, 40, 90, 22), (10, 300, 110, 18), (120, 250, 50, 14)])
logo = resized(app, 96)
side_rgba = side.convert('RGBA')
side_rgba.alpha_composite(logo, ((164 - 96) // 2, 70))
side_rgba.convert('RGB').save(os.path.join(ICONS, 'installer-sidebar.bmp'))

head = circles(pink_bg(150, 57, False), [(140, 6, 46, 24), (6, 60, 40, 16)])
head_rgba = head.convert('RGBA')
head_rgba.alpha_composite(resized(app, 44), (53, 6))
head_rgba.convert('RGB').save(os.path.join(ICONS, 'installer-header.bmp'))

print('icons written to', ICONS)


# macOS bundle icon (for builds on other desktop platforms)
try:
    _src = Image.open(os.path.join(ICONS, 'icon.png')).convert('RGBA')
    _src.save(os.path.join(ICONS, 'icon.icns'), sizes=[(16, 16), (32, 32), (64, 64), (128, 128), (256, 256), (512, 512)])
    print('icon.icns written')
except Exception as e:  # pragma: no cover
    print('icon.icns skipped:', e)


# ---------------------------------------------------------------------------------------------------------------
# Microsoft Store / MSIX assets  ->  msix/Assets (copy this folder next to AppxManifest.xml, see msix/README.md)
# Naming follows the Windows resource rules, so Windows picks the right size for every scale, view and theme:
#   scale-100/125/150/200/400, targetsize-N (+ _altform-unplated / _altform-lightunplated for the taskbar and Start list)
# ---------------------------------------------------------------------------------------------------------------
MSIX = os.path.join(ROOT, 'msix', 'Assets')
STORE = os.path.join(ROOT, 'msix', 'store-listing')
os.makedirs(MSIX, exist_ok=True)
os.makedirs(STORE, exist_ok=True)
SCALES = {100: 1.0, 125: 1.25, 150: 1.5, 200: 2.0, 400: 4.0}
# the icon fills its square (tiles need breathing room, so tile logos use ~66 % of the shorter side)


def on_canvas(w, h, fill):
    """The app icon centred on a transparent w x h canvas, `fill` = share of the shorter side"""
    side = max(1, round(min(w, h) * fill))
    cv = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ic = resized(app, side)
    cv.alpha_composite(ic, ((w - side) // 2, (h - side) // 2))
    return cv


def tile_set(name, w, h, fill):
    for sc, k in SCALES.items():
        on_canvas(round(w * k), round(h * k), fill).save(os.path.join(MSIX, f'{name}.scale-{sc}.png'))


tile_set('Square44x44Logo', 44, 44, 0.94)    # app list / taskbar: nearly full-bleed
tile_set('Square71x71Logo', 71, 71, 0.70)
tile_set('Square150x150Logo', 150, 150, 0.66)
tile_set('Wide310x150Logo', 310, 150, 0.66)
tile_set('Square310x310Logo', 310, 310, 0.66)
tile_set('StoreLogo', 50, 50, 0.94)
tile_set('BadgeLogo', 24, 24, 0.94)
tile_set('LockScreenLogo', 24, 24, 0.94)

# taskbar, title bar, Alt-Tab, Explorer (small / medium / large / extra large icons) and Start list
for t in (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256):
    img = on_canvas(t, t, 1.0)
    img.save(os.path.join(MSIX, f'Square44x44Logo.targetsize-{t}.png'))
    img.save(os.path.join(MSIX, f'Square44x44Logo.targetsize-{t}_altform-unplated.png'))
    img.save(os.path.join(MSIX, f'Square44x44Logo.targetsize-{t}_altform-lightunplated.png'))

# splash screen: brand colour + logo
for sc, k in SCALES.items():
    w, h = round(620 * k), round(300 * k)
    bg = Image.new('RGBA', (w, h), BRAND + (255,))
    side_px = round(h * 0.5)
    bg.alpha_composite(resized(app, side_px), ((w - side_px) // 2, (h - side_px) // 2))
    bg.save(os.path.join(MSIX, f'SplashScreen.scale-{sc}.png'))

# Partner Center -> Store listing -> "Store logos" (exact sizes the Store asks for)
#   9:16 poster art 720x1080 / 1440x2160 and 1:1 box art 1080x1080 / 2160x2160 : artwork with a background
#   1:1 app tile icon 300x300 / 150x150 / 71x71 : the icon alone on a TRANSPARENT background
for f in os.listdir(STORE):
    os.remove(os.path.join(STORE, f))
for px in (300, 150, 71):
    resized(app, px).save(os.path.join(STORE, f'app-tile-icon-{px}x{px}.png'))

ROBOTO = '/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf'


def font(px, weight):
    """Roboto (variable) when installed, otherwise a common system font"""
    for path, variable in ((ROBOTO, True), ('C:/Windows/Fonts/segoeuib.ttf' if weight >= 600 else 'C:/Windows/Fonts/segoeui.ttf', False),
                           ('/System/Library/Fonts/Helvetica.ttc', False), ('DejaVuSans-Bold.ttf' if weight >= 600 else 'DejaVuSans.ttf', False)):
        try:
            f = ImageFont.truetype(path, px)
            if variable:
                f.set_variation_by_axes([weight, 100])  # axes: weight, width
            return f
        except Exception:
            continue
    return ImageFont.load_default()


def store_art(w, h):
    """Dark plum background with soft Expressive shapes, the icon and the name"""
    img = Image.new('RGBA', (w, h))
    px = img.load()
    top, bot = (66, 12, 36), (20, 5, 13)
    col = Image.new('RGBA', (1, h))
    for y in range(h):
        t = y / (h - 1)
        col.putpixel((0, y), tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
    img = col.resize((w, h))
    # soft pink glow behind the icon
    glow = Image.new('L', (w, h), 0)
    gs = int(min(w, h) * 0.95)
    cy = int(h * (0.36 if h > w else 0.40))
    ImageDraw.Draw(glow).ellipse((w // 2 - gs // 2, cy - gs // 2, w // 2 + gs // 2, cy + gs // 2), fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(gs * 0.18))
    pink = Image.new('RGBA', (w, h), BRAND + (0,))
    pink.putalpha(glow)
    img = Image.alpha_composite(img, pink)
    # faint shapes
    for (cx, cyy, sz, lobes, a) in ((0.0, 0.06, 0.8, 8, 26), (1.0, 0.98, 0.7, 6, 22)):
        side = int(min(w, h) * sz)
        m = cookie_mask(side, radius_ratio=0.48, lobes=lobes, depth=0.05).point(lambda v, a=a: int(v * a / 255))
        sh = Image.new('RGBA', (side, side), SOFT + (0,))
        sh.putalpha(m)
        img.alpha_composite(sh, (int(w * cx - side / 2), int(h * cyy - side / 2)))
    # icon
    isz = int(min(w * 0.64, h * 0.40) if h > w else min(w, h) * 0.52)
    ic = resized(app, isz)
    iy = int(h * 0.36 - isz / 2) if h > w else int(h * 0.40 - isz / 2)
    img.alpha_composite(ic, ((w - isz) // 2, iy))
    # name + tagline
    d = ImageDraw.Draw(img)
    big = font(int(w * 0.105), 700)
    small = font(int(w * 0.042), 400)
    ty = iy + isz + int(h * 0.05)
    d.text((w / 2, ty), 'Material Music', font=big, fill=(255, 255, 255, 255), anchor='mt')
    d.text((w / 2, ty + int(w * 0.14)), 'Offline music player', font=small, fill=SOFT + (255,), anchor='mt')
    return img


for (w, h, name) in ((1440, 2160, 'poster-art-1440x2160'), (2160, 2160, 'box-art-2160x2160')):
    art = store_art(w, h)
    art.convert('RGB').save(os.path.join(STORE, name + '.png'), optimize=True)
    half = art.resize((w // 2, h // 2), Image.LANCZOS).convert('RGB')
    half.save(os.path.join(STORE, name.replace(str(w), str(w // 2)).replace(str(h), str(h // 2)) + '.png'), optimize=True)

print('msix assets written to', MSIX)
