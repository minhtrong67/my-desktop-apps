#!/usr/bin/env python3
"""
Fluent Note - icon generator (Microsoft Fluent style, Windows 11 app-icon look)

Everything is drawn from code, so the whole icon family stays reproducible and can be re-themed by editing the
palette below. Design: a rounded square ("squircle") with a soft top-to-bottom accent gradient and a faint
top light, holding a white note page with a folded corner and a gentle drop shadow - the layered, softly lit
look of Windows 11 icons.

    pip install pillow
    python tools/generate_icons.py          (or: pnpm icons)

Outputs
  app/public/logo.svg          vector mark used as the web favicon
  src-tauri/icons/             app icon set (png, ico, icns, Windows Store logos)
  src-tauri/icons/installer/   installer.ico, uninstall.ico, NSIS + WiX imagery
  src-tauri/icons/filetype.ico document icon shown for associated files (txt, md, json ...)
  src-tauri/icons/msix/        MSIX assets (all scales, targetsize + unplated variants, file-type logo)
  and it keeps bundle.fileAssociations in tauri.conf.json in sync with tools/filetypes.json
"""
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "src-tauri" / "icons"
INSTALLER = ICONS / "installer"
for d in (ICONS, INSTALLER, ROOT / "app" / "public"):
    d.mkdir(parents=True, exist_ok=True)

# --- palettes (Windows blue accent; red for the uninstaller) ---------------------------------
THEMES = {
    "blue": dict(top=(72, 170, 247), bottom=(0, 92, 180), shadow=(0, 40, 100), page_bottom=(226, 238, 251),
                 fold=(196, 222, 247), ink_top=(48, 140, 222), ink_bottom=(12, 104, 188)),
    "red": dict(top=(242, 116, 112), bottom=(176, 28, 36), shadow=(90, 8, 12), page_bottom=(252, 232, 232),
                fold=(250, 206, 204), ink_top=(220, 70, 70), ink_bottom=(176, 28, 36)),
}
SURFACE = (243, 243, 243)  # Windows 11 Mica light grey, behind installer imagery
WHITE = (255, 255, 255)

DESIGN = 1024     # output grid
K = 3             # supersampling factor
U = DESIGN / 100  # the mark is authored on a 100 x 100 grid (same numbers as the in-app SVG mark)
S = DESIGN * K


def s(v):
    return int(round(v * K))


def u(v):
    return s(v * U)


def hexc(c):
    return "#%02x%02x%02x" % tuple(c)


def vgrad(size, top, bottom):
    """Vertical gradient image (RGBA)."""
    return ImageOps.colorize(Image.linear_gradient("L").resize(size), black=top, white=bottom).convert("RGBA")


def mask(fn):
    m = Image.new("L", (S, S), 0)
    fn(ImageDraw.Draw(m))
    return m


def rrect(d, box, r, fill=255):
    x0, y0, x1, y1 = box
    d.rounded_rectangle((u(x0), u(y0), u(x1), u(y1)), radius=u(r), fill=fill)


def poly(d, pts, fill=255):
    d.polygon([(u(x), u(y)) for x, y in pts], fill=fill)


# Two drawings of the same mark: the full one, and a bolder one for 16-32 px where thin details would turn to mush
FULL = dict(page=(28, 27, 67, 76), r=5, cut=[(55, 26), (68, 26), (68, 40)], fold=[(55, 27), (55, 39), (67, 39)],
            lines=[(36, 48, 60), (36, 58, 60), (36, 68, 50)], lh=4.6, shadow=(2.4, 2.2, 0.38), badge=(76, 76, 19))
COMPACT = dict(page=(24, 18, 76, 82), r=7, cut=[(57, 17), (77, 17), (77, 38)], fold=[(57, 19), (57, 37), (75, 37)],
               lines=[(34, 50, 66), (34, 64, 58)], lh=8, shadow=(1.6, 1.6, 0.30), badge=(73, 73, 24))


def logo(theme="blue", badge=None, compact=False):
    """The mark. `badge` = None | 'install' | 'uninstall'. `compact` selects the simplified small-size drawing."""
    t = THEMES[theme]
    G = COMPACT if compact else FULL
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 1. squircle with accent gradient + soft top light
    bg = mask(lambda d: rrect(d, (2, 2, 98, 98), 22))
    img.paste(vgrad((S, S), t["top"], t["bottom"]), (0, 0), bg)
    light = ImageOps.invert(Image.linear_gradient("L").resize((S, S))).point(lambda v: int(v * 0.16))
    img.paste(Image.new("RGBA", (S, S), WHITE + (255,)), (0, 0), ImageChops.multiply(light, bg))

    # 2. page with a folded top-right corner and a soft shadow
    def page_shape(d):
        rrect(d, G["page"], G["r"])
        poly(d, G["cut"], 0)  # cut the corner away

    page = mask(page_shape)
    dy, blur, alpha = G["shadow"]
    shadow = ImageChops.offset(page, 0, u(dy)).filter(ImageFilter.GaussianBlur(u(blur))).point(lambda v: int(v * alpha))
    img.paste(Image.new("RGBA", (S, S), t["shadow"] + (255,)), (0, 0), shadow)
    img.paste(vgrad((S, S), WHITE, t["page_bottom"]), (0, 0), page)
    img.paste(Image.new("RGBA", (S, S), t["fold"] + (255,)), (0, 0), mask(lambda d: poly(d, G["fold"])))

    # 3. text lines, with a gentle gradient
    def lines(d):
        for x0, y, x1 in G["lines"]:
            rrect(d, (x0, y, x1, y + G["lh"]), G["lh"] / 2)

    img.paste(vgrad((S, S), t["ink_top"], t["ink_bottom"]), (0, 0), mask(lines))

    # 4. optional status badge (installer / uninstaller)
    if badge:
        d = ImageDraw.Draw(img)
        cx, cy, r = G["badge"]
        ring = tuple(int(t["top"][i] + (t["bottom"][i] - t["top"][i]) * 0.85) for i in range(3))
        d.ellipse((u(cx - r - 3.2), u(cy - r - 3.2), u(cx + r + 3.2), u(cy + r + 3.2)), fill=ring + (255,))
        fill, ink = ((10, 58, 112), WHITE) if badge == "install" else ((255, 226, 224), (176, 28, 36))
        d.ellipse((u(cx - r), u(cy - r), u(cx + r), u(cy + r)), fill=fill + (255,))
        k = r / 19  # the glyph scales with the badge
        if badge == "install":  # arrow into a tray
            rrect(d, (cx - 2.8 * k, cy - 11 * k, cx + 2.8 * k, cy + 2 * k), 2.8 * k, ink + (255,))
            poly(d, [(cx - 9 * k, cy - 1 * k), (cx + 9 * k, cy - 1 * k), (cx, cy + 9 * k)], ink + (255,))
            rrect(d, (cx - 11 * k, cy + 9.5 * k, cx + 11 * k, cy + 13.5 * k), 2 * k, ink + (255,))
        else:  # cross
            w = u(5.6 * k)
            for p, q in (((-8, -8), (8, 8)), ((8, -8), (-8, 8))):
                d.line([(u(cx + p[0] * k), u(cy + p[1] * k)), (u(cx + q[0] * k), u(cy + q[1] * k))], fill=ink + (255,), width=w)
                for px, py in (p, q):
                    d.ellipse((u(cx + px * k) - w // 2, u(cy + py * k) - w // 2, u(cx + px * k) + w // 2, u(cy + py * k) + w // 2), fill=ink + (255,))
    return img.resize((DESIGN, DESIGN), Image.LANCZOS)


def svg_mark():
    t = THEMES["blue"]
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>'
        f'<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hexc(t["top"])}"/><stop offset="1" stop-color="{hexc(t["bottom"])}"/></linearGradient>'
        '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        f'<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="{hexc(t["page_bottom"])}"/></linearGradient>'
        f'<linearGradient id="l" gradientUnits="userSpaceOnUse" x1="0" y1="48" x2="0" y2="73"><stop offset="0" stop-color="{hexc(t["ink_top"])}"/><stop offset="1" stop-color="{hexc(t["ink_bottom"])}"/></linearGradient>'
        f'<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2.4" stdDeviation="2.2" flood-color="{hexc(t["shadow"])}" flood-opacity=".38"/></filter></defs>'
        '<rect x="2" y="2" width="96" height="96" rx="22" fill="url(#b)"/>'
        '<rect x="2" y="2" width="96" height="96" rx="22" fill="url(#g)"/>'
        '<path filter="url(#s)" d="M33 27h22l12 12v32a5 5 0 0 1-5 5H33a5 5 0 0 1-5-5V32a5 5 0 0 1 5-5z" fill="url(#p)"/>'
        f'<path d="M55 27l12 12H59a4 4 0 0 1-4-4z" fill="{hexc(t["fold"])}"/>'
        '<rect x="36" y="48" width="24" height="4.6" rx="2.3" fill="url(#l)"/>'
        '<rect x="36" y="58" width="24" height="4.6" rx="2.3" fill="url(#l)"/>'
        '<rect x="36" y="68" width="14" height="4.6" rx="2.3" fill="url(#l)"/></svg>'
    )


def save_png_set(master, folder):
    sizes = {"32x32.png": 32, "64x64.png": 64, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512}
    for name, px in sizes.items():
        master.resize((px, px), Image.LANCZOS).save(folder / name)
    for px in (30, 44, 71, 89, 107, 142, 150, 284, 310):  # Windows Store / MSIX logos
        master.resize((px, px), Image.LANCZOS).save(folder / f"Square{px}x{px}Logo.png")
    master.resize((50, 50), Image.LANCZOS).save(folder / "StoreLogo.png")


# Windows picks the closest frame for each display scale (100% / 125% / 150% / 200% ...), so ship them all.
ICO_SIZES = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256]
COMPACT_UP_TO = 32


def ico_frames(theme="blue", badge=None):
    full = logo(theme, badge)
    small = logo(theme, badge, compact=True)
    return [(px, (small if px <= COMPACT_UP_TO else full).resize((px, px), Image.LANCZOS)) for px in ICO_SIZES]


def write_ico(path, frames):
    """Writes an .ico with classic BMP frames (best compatibility with installers) and a PNG frame for 256 px."""
    import io
    import struct

    blobs = []
    for px, im in frames:
        im = im.convert("RGBA")
        if px >= 256:
            buf = io.BytesIO()
            im.save(buf, "PNG")
            blobs.append((px, buf.getvalue()))
            continue
        pixels = im.load()
        rows = bytearray()
        for y in range(px - 1, -1, -1):  # bottom-up BGRA
            for x in range(px):
                r, g, b, a = pixels[x, y]
                rows += bytes((b, g, r, a))
        mask_stride = ((px + 31) // 32) * 4  # AND mask: all zero, the alpha channel does the work
        header = struct.pack("<IiiHHIIiiII", 40, px, px * 2, 1, 32, 0, len(rows) + mask_stride * px, 0, 0, 0, 0)
        blobs.append((px, header + bytes(rows) + bytes(mask_stride * px)))
    out = bytearray(struct.pack("<HHH", 0, 1, len(blobs)))
    offset = 6 + 16 * len(blobs)
    for px, data in blobs:
        out += struct.pack("<BBBBHHII", 0 if px >= 256 else px, 0 if px >= 256 else px, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    for _, data in blobs:
        out += data
    Path(path).write_bytes(bytes(out))


# --- app icon set --------------------------------------------------------------------------
app = logo()
app_small = logo(compact=True)
save_png_set(app, ICONS)
for name, px in (("32x32.png", 32),):  # the 32 px PNG uses the bolder small-size drawing
    app_small.resize((px, px), Image.LANCZOS).save(ICONS / name)
write_ico(ICONS / "icon.ico", ico_frames())
app.save(ICONS / "icon.icns")

(ROOT / "app" / "public" / "logo.svg").write_text(svg_mark(), encoding="utf-8")
write_ico(ROOT / "app" / "public" / "favicon.ico", [f for f in ico_frames() if f[0] in (16, 32, 48)])

# --- installer / uninstaller ----------------------------------------------------------------
installer = logo(badge="install")
uninstall = logo(theme="red", badge="uninstall")
write_ico(INSTALLER / "installer.ico", ico_frames(badge="install"))
write_ico(INSTALLER / "uninstall.ico", ico_frames("red", "uninstall"))
installer.resize((256, 256), Image.LANCZOS).save(INSTALLER / "installer.png")
uninstall.resize((256, 256), Image.LANCZOS).save(INSTALLER / "uninstall.png")


def soft_square(img, x, y, w, h, radius, fill):
    layer = Image.new("RGBA", (img.width * 3, img.height * 3), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle((x * 3, y * 3, (x + w) * 3, (y + h) * 3), radius=radius * 3, fill=fill)
    small = layer.resize(img.size, Image.LANCZOS)
    img.paste(small, (0, 0), small)


def sidebar(size, mark):
    """Installer side panel: light Mica-like gradient with two soft accent tiles."""
    img = vgrad(size, (248, 249, 251), (224, 236, 249)).convert("RGB")
    soft_square(img, -30, size[1] - 150, 150, 150, 34, (0, 120, 212, 34))
    soft_square(img, size[0] - 70, size[1] - 235, 110, 110, 28, (0, 120, 212, 26))
    m = mark.resize((88, 88), Image.LANCZOS)
    img.paste(m, ((size[0] - 88) // 2, 30), m)
    return img


# NSIS header (150x57), uninstaller header, sidebar (164x314)
for name, mark in (("nsis-header.bmp", app), ("nsis-header-uninstall.bmp", uninstall)):
    h = Image.new("RGB", (150, 57), SURFACE)
    m = mark.resize((44, 44), Image.LANCZOS)
    h.paste(m, (98, 6), m)
    h.save(INSTALLER / name)

sidebar((164, 314), app).save(INSTALLER / "nsis-sidebar.bmp")

# WiX (MSI) banner 493x58 and dialog 493x312
banner = Image.new("RGB", (493, 58), SURFACE)
m = app.resize((44, 44), Image.LANCZOS)
banner.paste(m, (440, 7), m)
banner.save(INSTALLER / "wix-banner.bmp")

dialog = Image.new("RGB", (493, 312), SURFACE)
dialog.paste(sidebar((164, 312), app), (0, 0))
dialog.save(INSTALLER / "wix-dialog.bmp")


# --- file-type icon: a note page carrying the app badge ---------------------------------------
def filetype_logo(compact=False):
    big = 1024
    sc = 2
    n = big * sc
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    page = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    x0, y0, x1, y1, fold = 190 * sc, 70 * sc, 834 * sc, 954 * sc, 230 * sc
    d.rounded_rectangle((x0, y0, x1, y1), radius=56 * sc, fill=(255, 255, 255, 255))
    d.polygon([(x1 - fold, y0 - 4 * sc), (x1 + 4 * sc, y0 - 4 * sc), (x1 + 4 * sc, y0 + fold)], fill=(0, 0, 0, 0))
    d.polygon([(x1 - fold, y0), (x1, y0 + fold), (x1 - fold + 40 * sc, y0 + fold), (x1 - fold, y0 + fold - 40 * sc)], fill=(196, 222, 247, 255))
    shadow = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    shadow.paste((0, 40, 100, 90), (0, 14 * sc), page.getchannel("A"))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14 * sc))
    img = Image.alpha_composite(img, shadow)
    img = Image.alpha_composite(img, page)
    d = ImageDraw.Draw(img)
    lines = [(0.36, 0.62), (0.50, 0.5)] if compact else [(0.3, 0.62), (0.40, 0.55), (0.50, 0.62)]
    for i, (top, w) in enumerate(lines):
        ly = int(n * top)
        d.rounded_rectangle((x0 + 90 * sc, ly, x0 + 90 * sc + int((x1 - x0 - 180 * sc) * w), ly + (62 if compact else 46) * sc), radius=30 * sc, fill=(24, 120, 206, 255))
    badge = (app_small if compact else app).resize((int(n * (0.5 if compact else 0.44)),) * 2, Image.LANCZOS)
    bx, by = int(n * 0.5), int(n * 0.54)
    img.alpha_composite(badge, (bx, by + (0 if compact else 20 * sc)))
    return img.resize((big, big), Image.LANCZOS)


FILE_BIG, FILE_SMALL = filetype_logo(), filetype_logo(compact=True)
write_ico(ICONS / "filetype.ico", [(px, (FILE_SMALL if px <= COMPACT_UP_TO else FILE_BIG).resize((px, px), Image.LANCZOS)) for px in ICO_SIZES])

# --- MSIX assets (AppxManifest.xml points at the base names; Windows picks the best scale / target size) ----
MSIX = ICONS / "msix" / "Assets"
MSIX.mkdir(parents=True, exist_ok=True)
SCALES = {100: 1.0, 125: 1.25, 150: 1.5, 200: 2.0, 400: 4.0}


def mark_on(w, h, ratio=0.78):
    """The app mark centred on a transparent canvas (for wide / large tiles and the splash screen)."""
    side = int(min(w, h) * ratio)
    c = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    c.alpha_composite(app.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2))
    return c


for sc, f in SCALES.items():
    for base, (bw, bh) in {"Square44x44Logo": (44, 44), "Square71x71Logo": (71, 71), "Square150x150Logo": (150, 150),
                           "Square310x310Logo": (310, 310), "StoreLogo": (50, 50)}.items():
        w, h = round(bw * f), round(bh * f)
        src = app_small if w <= COMPACT_UP_TO else app
        (src.resize((w, h), Image.LANCZOS) if bw == bh and base != "Square310x310Logo" and base != "Square150x150Logo" else mark_on(w, h, 0.84)).save(MSIX / f"{base}.scale-{sc}.png")
    mark_on(round(310 * f), round(150 * f), 0.84).save(MSIX / f"Wide310x150Logo.scale-{sc}.png")
    mark_on(round(620 * f), round(300 * f), 0.5).save(MSIX / f"SplashScreen.scale-{sc}.png")

for px in (16, 24, 32, 48, 256):  # taskbar, Start, Explorer, title bar: full-bleed icon, no tile plate behind it
    src = (app_small if px <= COMPACT_UP_TO else app).resize((px, px), Image.LANCZOS)
    for suffix in ("", "_altform-unplated", "_altform-lightunplated"):
        src.save(MSIX / f"Square44x44Logo.targetsize-{px}{suffix}.png")
    (FILE_SMALL if px <= COMPACT_UP_TO else FILE_BIG).resize((px, px), Image.LANCZOS).save(MSIX / f"FileLogo.targetsize-{px}.png")
for sc, f in SCALES.items():
    (FILE_BIG.resize((round(44 * f),) * 2, Image.LANCZOS)).save(MSIX / f"FileLogo.scale-{sc}.png")

# --- file associations: one list (tools/filetypes.json) feeds Tauri/NSIS and the MSIX manifest snippet ------
TYPES = json.loads((ROOT / "tools" / "filetypes.json").read_text(encoding="utf-8"))
conf_path = ROOT / "src-tauri" / "tauri.conf.json"
conf = json.loads(conf_path.read_text(encoding="utf-8"))
conf["bundle"]["fileAssociations"] = [
    {"ext": exts, "name": name, "description": name, "role": "Editor"} for name, exts in TYPES.items()
]
conf_path.write_text(json.dumps(conf, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

hook = ["; Generated by tools/generate_icons.py: gives every associated file the document icon (not the app icon)", "!macro NSIS_HOOK_POSTINSTALL"]
for name in TYPES:
    hook.append(f'  WriteRegStr SHCTX "Software\\Classes\\{name}\\DefaultIcon" "" "$INSTDIR\\filetype.ico,0"')
hook += ["  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'", "!macroend", ""]
(ROOT / "src-tauri" / "installer-hooks.nsh").write_text("\n".join(hook), encoding="utf-8")

xml = ['<!-- Paste inside <Extensions> of Package.appxmanifest (needs xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10") -->']
for i, (name, exts) in enumerate(TYPES.items(), 1):
    xml.append(f'<uap:Extension Category="windows.fileTypeAssociation">\n  <uap:FileTypeAssociation Name="fluentnote{i}">')
    xml.append(f"    <uap:DisplayName>{name}</uap:DisplayName>\n    <uap:Logo>Assets\\FileLogo.png</uap:Logo>")
    xml.append("    <uap:SupportedFileTypes>" + "".join(f"<uap:FileType>.{e}</uap:FileType>" for e in exts) + "</uap:SupportedFileTypes>")
    xml.append("  </uap:FileTypeAssociation>\n</uap:Extension>")
(ICONS / "msix" / "FileTypeAssociations.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")

print("Icons generated in", ICONS)
