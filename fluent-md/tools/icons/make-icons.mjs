// Generates the Fluent icon set: app icon, uninstall icon, installer images and favicon.
// Needs `sharp` (npm i -D sharp) and Python Pillow for the BMP files. Run: node tools/icons/make-icons.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'src-tauri/icons'), assets = path.join(root, 'assets');
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(assets, { recursive: true });

const GLYPH = 'M24 66V36l11 15 11-15v30M63 36v22M54 50l9 9 9-9';   // the "M↓" Markdown mark

const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs>${defs}</defs>${body}</svg>`;
const DEFS = `
  <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d3e4fb"/></linearGradient>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#35a6ff"/><stop offset="1" stop-color="#0067c8"/></linearGradient>`;

// One silhouette at every size (page + Markdown badge), so Explorer, taskbar and Store all show the same icon.
// No dark shadow or outline: at small sizes it reads as a black border. The page has a pale blue edge for light backgrounds.
const PAGE = `<path d="M24 3h37l24 24v62a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V11a8 8 0 0 1 8-8z" fill="url(#pg)" stroke="#9cc2ee" stroke-width="1.5"/>
  <path d="M61 3v17a7 7 0 0 0 7 7h17z" fill="#9ecbf7"/>`;
const badge = (y, h, stroke) => `<rect x="3" y="${y}" width="94" height="${h}" rx="11" fill="url(#bg)"/>
  <path d="M0 24V0l11 13L22 0v24M39 0v23M30 15l9 9 9-9" transform="translate(26 ${y + h / 2 - 12})" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`;

const appFull = svg(`${PAGE}
  <rect x="28" y="22" width="24" height="5" rx="2.5" fill="#8fb4e4"/><rect x="28" y="34" width="44" height="5" rx="2.5" fill="#b4cdee"/>
  ${badge(49, 40, 6.5)}`, DEFS);
/** 16 to 48 px: same shape without the text lines, with a taller badge and a heavier mark. */
const appSmall = svg(`${PAGE}
  <rect x="2" y="42" width="96" height="48" rx="12" fill="url(#bg)"/>
  <path d="M0 28V0l14 15L28 0v28M50 0v27M39 17l11 11 11-11" transform="translate(19.5 52)" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`, DEFS);

/** Uninstall icon: the same document in grey with a bin and a red badge. */
const BIN = 'M34 44h32M44 44v-5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v5M38 44l2 26a4 4 0 0 0 4 3.5h12a4 4 0 0 0 4-3.5l2-26M47 52v14M53 52v14';
const uninstall = svg(`
  <path d="M26 8h30l22 22v56a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z" fill="#e6eaf0"/>
  <path d="M56 8v16a6 6 0 0 0 6 6h16z" fill="#c4ccd8"/>
  <rect x="14" y="30" width="72" height="56" rx="10" fill="#5b6b82"/>
  <path d="${BIN}" transform="translate(0 6)" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="80" cy="20" r="13" fill="#c42b1c"/><path d="M74.5 14.5l11 11M85.5 14.5l-11 11" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>`, DEFS);
const uninstallSmall = svg(`
  <rect x="6" y="6" width="88" height="88" rx="20" fill="#5b6b82"/>
  <path d="${BIN}" transform="translate(50 50) scale(1.3) translate(-50 -52)" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`, DEFS);

fs.writeFileSync(path.join(assets, 'app-icon.svg'), appFull);
fs.writeFileSync(path.join(assets, 'uninstall-icon.svg'), uninstall);

const png = (s, size) => sharp(Buffer.from(s), { density: 384 }).resize(size, size).png().toBuffer();
const SMALL = new Set([16, 20, 24, 30, 32, 36, 40, 44, 48]);
const pick = (full, small, size) => (SMALL.has(size) ? small : full);

/** 32-bit bitmap entry. Explorer only reliably reads PNG compression for the 256 px frame. */
async function dib(source, size) {
  const px = await sharp(Buffer.from(source), { density: 384 }).resize(size, size).ensureAlpha().raw().toBuffer();
  const maskRow = Math.ceil(size / 32) * 4;
  const head = Buffer.alloc(40);
  head.writeUInt32LE(40, 0); head.writeInt32LE(size, 4); head.writeInt32LE(size * 2, 8); head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
  const color = Buffer.alloc(size * size * 4), mask = Buffer.alloc(maskRow * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, o = ((size - 1 - y) * size + x) * 4;
    color[o] = px[i + 2]; color[o + 1] = px[i + 1]; color[o + 2] = px[i]; color[o + 3] = px[i + 3];
    if (px[i + 3] === 0) mask[(size - 1 - y) * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return Buffer.concat([head, color, mask]);
}

const inner = (s) => s.replace(/<defs>[\s\S]*?<\/defs>/, '').replace(/<\/?svg[^>]*>/g, '');

/** Writes a multi-size .ico: bitmaps below 256 px, PNG at 256 px. */
async function ico(file, full, small, sizes) {
  const imgs = await Promise.all(sizes.map(async (s) => ({ s, buf: s >= 256 ? await png(full, s) : await dib(pick(full, small, s), s) })));
  const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let offset = 6 + imgs.length * 16; const dir = [], data = [];
  for (const { s, buf } of imgs) {
    const e = Buffer.alloc(16); e.writeUInt8(s >= 256 ? 0 : s, 0); e.writeUInt8(s >= 256 ? 0 : s, 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(buf.length, 8); e.writeUInt32LE(offset, 12);
    dir.push(e); data.push(buf); offset += buf.length;
  }
  fs.writeFileSync(file, Buffer.concat([head, ...dir, ...data]));
}

// Sizes Windows asks for: 16/20/24/32 (taskbar and title bars at 100% to 200%), 40/48 (lists), 64/96 (large icons), 128/256 (extra large).
// 32 px comes first because Tauri uses the first frame for the window icon.
const SIZES = [32, 16, 20, 24, 30, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256];
await ico(path.join(out, 'icon.ico'), appFull, appSmall, SIZES);
await ico(path.join(out, 'uninstall.ico'), uninstall, uninstallSmall, SIZES);
for (const [name, size, s] of [['32x32.png', 32, appSmall], ['64x64.png', 64, appFull], ['128x128.png', 128, appFull], ['128x128@2x.png', 256, appFull], ['icon.png', 512, appFull]]) fs.writeFileSync(path.join(out, name), await png(s, size));
fs.writeFileSync(path.join(root, 'app/public/favicon.svg'), appSmall);
fs.writeFileSync(path.join(root, 'app/public/icon.png'), await png(appFull, 256));
for (const [n, s] of [['Square30x30Logo', 30], ['Square44x44Logo', 44], ['Square71x71Logo', 71], ['Square89x89Logo', 89], ['Square107x107Logo', 107], ['Square142x142Logo', 142], ['Square150x150Logo', 150], ['Square284x284Logo', 284], ['Square310x310Logo', 310], ['StoreLogo', 50]]) fs.writeFileSync(path.join(out, n + '.png'), await png(pick(appFull, appSmall, s), s));

// Microsoft Store listing images (Partner Center > Store logos) and MSIX package assets.
const store = path.join(root, 'store'), msix = path.join(root, 'msix', 'Assets');
fs.mkdirSync(msix, { recursive: true });
// App tile icons keep a transparent background.
for (const s of [300, 150, 71]) fs.writeFileSync(path.join(store, `app-tile-${s}x${s}.png`), await png(appFull, s));
const art = (w, h) => {
  const icon = Math.round(w * 0.52), x = (w - icon) / 2, y = h * (h > w ? 0.22 : 0.15), fs_ = w * 0.105;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${DEFS}
  <linearGradient id="back" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef6ff"/><stop offset="1" stop-color="#b7d6fb"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#back)"/>
  <g transform="translate(${x} ${y}) scale(${icon / 100})">${inner(appFull)}</g>
  <text x="${w / 2}" y="${y + icon + fs_ * 1.5}" text-anchor="middle" font-family="Inter Display, Segoe UI, sans-serif" font-weight="600" font-size="${fs_}" fill="#0b3d73">Fluent MD</text>
  <text x="${w / 2}" y="${y + icon + fs_ * 2.35}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="${fs_ * 0.42}" fill="#33628f">Markdown editor and viewer</text></svg>`;
};
for (const [n, w, h] of [['poster', 720, 1080], ['poster', 1440, 2160], ['box', 1080, 1080], ['box', 2160, 2160]])
  await sharp(Buffer.from(art(w, h))).png().toFile(path.join(store, `${n}-${w}x${h}.png`));
for (const s of [16, 24, 32, 48, 256]) {
  const b = await png(pick(appFull, appSmall, s), s);
  for (const suffix of ['', '_altform-unplated', '_altform-lightunplated']) fs.writeFileSync(path.join(msix, `Square44x44Logo.targetsize-${s}${suffix}.png`), b);
}
for (const [n, base] of [['Square44x44Logo', 44], ['Square71x71Logo', 71], ['Square150x150Logo', 150], ['StoreLogo', 50]])
  for (const scale of [100, 200, 400]) fs.writeFileSync(path.join(msix, `${n}.scale-${scale}.png`), await png(appFull, base * scale / 100));

// ICNS (macOS) with PNG payloads
const icnsTypes = [['icp4', 16], ['icp5', 32], ['icp6', 64], ['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024]];
const chunks = [];
for (const [t, s] of icnsTypes) { const b = await png(pick(appFull, appSmall, s), s); const h = Buffer.alloc(8); h.write(t, 0, 'ascii'); h.writeUInt32BE(b.length + 8, 4); chunks.push(h, b); }
const body = Buffer.concat(chunks), hd = Buffer.alloc(8); hd.write('icns', 0, 'ascii'); hd.writeUInt32BE(body.length + 8, 4);
fs.writeFileSync(path.join(out, 'icon.icns'), Buffer.concat([hd, body]));

// Installer artwork (NSIS): sidebar 164x314 and header 150x57, converted to BMP below.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fmd-icons-'));
const sidebar = `<svg xmlns="http://www.w3.org/2000/svg" width="164" height="314" viewBox="0 0 164 314"><defs>${DEFS}
  <linearGradient id="sb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaf3ff"/><stop offset="1" stop-color="#c9defa"/></linearGradient></defs>
  <rect width="164" height="314" fill="url(#sb)"/>
  <circle cx="150" cy="40" r="90" fill="#3fa9ff" opacity=".18"/><circle cx="10" cy="300" r="110" fill="#0063c1" opacity=".14"/>
  <g transform="translate(22 52) scale(1.2)">${inner(appFull)}</g></svg>`;
const header = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="57" viewBox="0 0 150 57"><defs>${DEFS}</defs>
  <rect width="150" height="57" fill="#f9f9f9"/><g transform="translate(100 8) scale(.42)">${inner(appFull)}</g></svg>`;
fs.writeFileSync(`${tmp}/sidebar.png`, await sharp(Buffer.from(sidebar), { density: 288 }).resize(164, 314).flatten({ background: '#eaf3ff' }).png().toBuffer());
fs.writeFileSync(`${tmp}/header.png`, await sharp(Buffer.from(header), { density: 288 }).resize(150, 57).flatten({ background: '#f9f9f9' }).png().toBuffer());
execFileSync('python3', ['-c', `from PIL import Image
for src,dst in (('${tmp}/sidebar.png','${out}/installer-sidebar.bmp'),('${tmp}/header.png','${out}/installer-header.bmp')):
    Image.open(src).convert('RGB').save(dst,'BMP')`]);
console.log('icons ready');
