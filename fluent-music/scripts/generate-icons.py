"""
Generates every icon of Fluent Music from the SVG masters (Fluent 2 / Windows 11 style: layered blue-to-violet tile, glass music note).

    pip install pillow playwright      # chromium: python -m playwright install chromium
    python scripts/generate-icons.py   # or: npm run icons

Masters   public/icon.svg        full artwork with depth + drop shadow (>= 128 px)
          public/icon-small.svg  bolder, flat variant for 16-64 px
Outputs   src-tauri/icons/  icon.ico (16-256, 10 sizes) icon.icns icon.png 32x32 128x128 128x128@2x,
                            setup.ico, uninstall.ico, installer-header.bmp, installer-sidebar.bmp
          public/icon.png (256)
          msix/Assets/        Start tile, taskbar and Store-package logos (every scale / target size)
          msix/store-assets/  Microsoft Store listing images (poster 9:16, box art 1:1, tile icons)
"""
import io
import os

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ICONS = os.path.join(ROOT, 'src-tauri', 'icons')
PUBLIC = os.path.join(ROOT, 'public')
MSIX = os.path.join(ROOT, 'msix')
ASSETS = os.path.join(MSIX, 'Assets')
STORE = os.path.join(MSIX, 'store-assets')
for d in (ICONS, ASSETS, STORE):
    os.makedirs(d, exist_ok=True)
SMALL_LIMIT = 100  # below this the flat variant is used


def read(name):
    with open(os.path.join(PUBLIC, name), encoding='utf-8') as f:
        return f.read()


FULL, SMALL = read('icon.svg'), read('icon-small.svg')
_page = None
_cache = {}


def raster(size, small=None):
    """Render the master (or the small variant) at `size` px with a transparent background."""
    small = size < SMALL_LIMIT if small is None else small
    key = (size, small)
    if key not in _cache:
        _page.set_viewport_size({'width': size, 'height': size})
        _page.set_content(f'<style>html,body{{margin:0;background:transparent}}svg{{width:{size}px;height:{size}px;display:block}}</style>{SMALL if small else FULL}')
        _cache[key] = Image.open(io.BytesIO(_page.screenshot(omit_background=True))).convert('RGBA')
    return _cache[key].copy()


def _render(svg, size):
    _page.set_viewport_size({'width': size, 'height': size})
    _page.set_content(f'<style>html,body{{margin:0;background:transparent}}svg{{width:{size}px;height:{size}px;display:block}}</style>{svg}')
    return Image.open(io.BytesIO(_page.screenshot(omit_background=True))).convert('RGBA')


# the master keeps ~10% air and a drop shadow around the tile; Explorer and the taskbar add their own spacing, so the icon looked small
TIGHT_VIEWBOX = '90 74 844 844'


def raster_tight(size):
    """Rounded tile cropped close to its edges (no wasted margin). Flat variant for small sizes."""
    key = ('tight', size)
    if key not in _cache:
        svg = SMALL if size < SMALL_LIMIT else FULL.replace('viewBox="0 0 1024 1024"', f'viewBox="{TIGHT_VIEWBOX}"', 1)
        _cache[key] = _render(svg, size)
    return _cache[key].copy()


def raster_square(size):
    """Full-bleed square (no transparent corners): used where Windows puts its own plate behind the icon."""
    key = ('square', size)
    if key not in _cache:
        svg = SMALL.replace('x="24" y="24" width="976" height="976" rx="230"', 'x="0" y="0" width="1024" height="1024" rx="0"', 1)
        assert 'rx="0"' in svg
        _cache[key] = _render(svg, size)
    return _cache[key].copy()


def save(img, *path):
    img.save(os.path.join(*path))


# every size Windows asks for at 100 / 125 / 150 / 200 % display scaling (taskbar, title bar, Explorer, Start, installer)
ICO_SIZES = (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256)


def ico(path, sizes=ICO_SIZES, source=None):
    """PNG-compressed multi-size .ico; each entry is rendered natively, not downscaled."""
    imgs = [(source(s) if source else raster_tight(s)) for s in sizes]
    imgs[-1].save(path, format='ICO', sizes=[(s, s) for s in sizes], append_images=imgs[:-1])


def badge(img, kind):
    """Subtle corner badge: a down-arrow (installer) or a cross (uninstaller) on a white disc."""
    s = img.width
    d = ImageDraw.Draw(img)
    r = int(s * 0.19)
    cx, cy = s - r - int(s * 0.07), s - r - int(s * 0.07)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255, 255))
    col = (0, 120, 212, 255) if kind == 'setup' else (196, 43, 28, 255)
    w = max(2, int(s * 0.04))
    k = int(r * 0.5)
    if kind == 'setup':
        d.line((cx, cy - k, cx, cy + k), fill=col, width=w)
        d.line((cx - k, cy, cx, cy + k), fill=col, width=w)
        d.line((cx + k, cy, cx, cy + k), fill=col, width=w)
    else:
        d.line((cx - k, cy - k, cx + k, cy + k), fill=col, width=w)
        d.line((cx - k, cy + k, cx + k, cy - k), fill=col, width=w)
    return img


def gradient(w, h, c1, c2):
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / max(1, w - 1) * 0.4 + y / max(1, h - 1) * 0.6)
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(c1, c2))
    return img


def paste(dst, src, xy):
    dst.paste(src, xy, src)


SCALES = {100: 1.0, 125: 1.25, 150: 1.5, 200: 2.0, 400: 4.0}


def tile(w, h, fill=0.8):
    """Logo centred on a transparent w x h canvas (Windows draws the tile colour behind it)."""
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    art = raster(max(16, round(min(w, h) * fill)))
    out.paste(art, ((w - art.width) // 2, (h - art.height) // 2), art)
    return out


def msix_assets():
    """Package logos. Square44x44 is the taskbar / Start list icon (the artwork fills the square); tiles keep some air around it."""
    def out(name, img):
        img.save(os.path.join(ASSETS, name))

    for base, (w, h), fill in [('Square71x71Logo', (71, 71), 0.82), ('Square150x150Logo', (150, 150), 0.82),
                               ('Wide310x150Logo', (310, 150), 0.82), ('Square310x310Logo', (310, 310), 0.82), ('StoreLogo', (50, 50), 1.0),
                               ('SplashScreen', (620, 300), 0.5)]:
        out(f'{base}.png', tile(w, h, fill))  # unqualified file: always found, whatever the scale
        for sc, f in SCALES.items():
            out(f'{base}.scale-{sc}.png', tile(round(w * f), round(h * f), fill))
    # Square44x44: plain / scale files get a full-bleed square, because Windows draws its own plate behind them (Settings > Apps, Start list);
    # "unplated" files get the rounded tile cropped tight (taskbar, title bar, Alt-Tab, Explorer).
    for sc, f in SCALES.items():
        out(f'Square44x44Logo.scale-{sc}.png', raster_square(round(44 * f)))
    out('Square44x44Logo.png', raster_square(44))
    for t in (16, 20, 24, 30, 32, 36, 40, 44, 48, 60, 64, 72, 80, 96, 256):
        out(f'Square44x44Logo.targetsize-{t}.png', raster_square(t))
        out(f'Square44x44Logo.targetsize-{t}_altform-unplated.png', raster_tight(t))
        out(f'Square44x44Logo.targetsize-{t}_altform-lightunplated.png', raster_tight(t))
    # File icon for .mp3 / .flac ... in Explorer: its own asset, rendered natively up to 256 px so large views stay sharp
    out('FileLogo.png', raster_tight(256))
    for sc, f in SCALES.items():
        out(f'FileLogo.scale-{sc}.png', raster_tight(min(256, round(48 * f))))
    for t in (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256):
        out(f'FileLogo.targetsize-{t}.png', raster_tight(t))


STORE_HTML = """<style>
html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden}}
body{{font-family:'Inter','Segoe UI',system-ui,sans-serif;color:#fff;position:relative;
 background:radial-gradient(120% 70% at 18% 0%,#2e8cff 0%,rgba(46,140,255,0) 60%),radial-gradient(90% 60% at 100% 100%,#7b4fe0 0%,rgba(123,79,224,0) 65%),linear-gradient(160deg,#0c1d4a,#101033 70%)}}
.ring{{position:absolute;border-radius:50%;border:2px solid rgba(255,255,255,.07)}}
.wrap{{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:{just};padding:{pad}px}}
svg{{width:{icon}px;height:{icon}px;filter:drop-shadow(0 18px 36px rgba(0,0,0,.35))}}
h1{{margin:{gap}px 0 0;font-size:{t1}px;font-weight:700;letter-spacing:-.02em}}
p{{margin:10px 0 0;font-size:{t2}px;font-weight:500;color:rgba(255,255,255,.78)}}
.chips{{display:flex;gap:12px;margin-top:{gap}px;flex-wrap:wrap;justify-content:center}}
.chips span{{padding:9px 18px;border-radius:99px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);font-size:{t3}px;font-weight:500}}
</style>
<div class="ring" style="width:{r1}px;height:{r1}px;left:{rx}px;top:{ry}px"></div>
<div class="ring" style="width:{r2}px;height:{r2}px;left:{rx2}px;top:{ry2}px"></div>
<div class="wrap">{svg}<h1>Fluent Music</h1><p>Offline Player</p><div class="chips"><span>Local library</span><span>Equalizer</span><span>Lyrics</span><span>Statistics</span></div></div>"""


def store_assets():
    """Store listing art: 9:16 poster and 1:1 box art (each at 1x and 2x), plus the 1:1 app tile icons."""
    for name, (w, h), cfg in [
        ('poster', (720, 1080), dict(just='center', pad=60, icon=300, gap=40, t1=64, t2=30, t3=22, r1=900, rx=-90, ry=520, r2=620, rx2=250, ry2=-200)),
        ('boxart', (1080, 1080), dict(just='center', pad=60, icon=380, gap=40, t1=84, t2=36, t3=26, r1=1100, rx=-200, ry=480, r2=700, rx2=520, ry2=-260)),
    ]:
        for scale in (1, 2):
            ctx = _page.context.browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale)
            pg = ctx.new_page()
            pg.set_content(STORE_HTML.format(w=w, h=h, svg=FULL, **cfg))
            pg.screenshot(path=os.path.join(STORE, f'{name}-{w * scale}x{h * scale}.png'))
            ctx.close()
    for s in (300, 150, 71):
        save(raster(s), STORE, f'tile-{s}x{s}.png')


def main():
    global _page
    with sync_playwright() as p:
        browser = p.chromium.launch()
        _page = browser.new_page(device_scale_factor=1)

        # app icons
        for name, s in [('32x32', 32), ('128x128', 128), ('128x128@2x', 256), ('icon', 512)]:
            save(raster_tight(s), ICONS, f'{name}.png')
        ico(os.path.join(ICONS, 'icon.ico'))
        raster(1024, False).save(os.path.join(ICONS, 'icon.icns'), format='ICNS')  # macOS / cross-platform bundles

        # installer / uninstaller (subtle badge on the large renders only)
        for kind in ('setup', 'uninstall'):
            ico(os.path.join(ICONS, f'{kind}.ico'), source=lambda s, k=kind: badge(raster_tight(s), k) if s >= 48 else raster_tight(s))

        # NSIS artwork, light Fluent surface (#F3F3F3) with a soft blue wash
        hdr = Image.new('RGB', (150, 57), (243, 243, 243))
        paste_wash = gradient(150, 57, (243, 243, 243), (221, 234, 250))
        hdr.paste(paste_wash)
        paste(hdr, raster(48), (150 - 48 - 8, 4))
        hdr.save(os.path.join(ICONS, 'installer-header.bmp'), format='BMP')

        side = gradient(164, 314, (243, 243, 243), (205, 222, 248))
        d = ImageDraw.Draw(side)
        d.ellipse((-60, 180, 200, 440), fill=(222, 233, 250))
        d.ellipse((20, 230, 260, 470), fill=(206, 221, 247))
        side_rgba = side.convert('RGBA')
        paste(side_rgba, raster(112), (26, 70))
        side_rgba.convert('RGB').save(os.path.join(ICONS, 'installer-sidebar.bmp'), format='BMP')

        # in-app logo
        save(raster(256), PUBLIC, 'icon.png')

        msix_assets()
        store_assets()
        browser.close()
    print('Icons written to', ICONS)


if __name__ == '__main__':
    main()
