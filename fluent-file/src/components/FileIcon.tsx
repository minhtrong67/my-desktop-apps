import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppWindow, File, FileArchive, FileAudio, FileCode2, FileImage, FileSpreadsheet, FileText, FileVideo, Presentation, type IconType } from '../lib/icons';
import type { Entry } from '../lib/types';
import { FolderIcon } from './FolderIcon';
import { catOf, isRaster, isSvg } from '../lib/fileTypes';
import { useSettings } from '../store/settings';
import { pk } from '../lib/paths';
import { EXT_GLYPH, GLYPHS } from '../lib/fileGlyphs.generated';
import { extOf } from '../lib/paths';
import { api, convertFileSrc } from '../lib/api';

const ICONS: Record<string, IconType> = {
  image: FileImage, video: FileVideo, audio: FileAudio, archive: FileArchive, doc: FileText, sheet: FileSpreadsheet,
  slide: Presentation, code: FileCode2, exe: AppWindow, text: FileText, file: File
};
/* Default: Fluent icons (outline glyphs tinted by type, the app's folder), with Windows' own icon only for programs and shortcuts.
   With "Windows icons" on, every file and folder shows the icon Explorer shows (empty until it arrives; the Fluent icon if Windows has none). */
const OWN_NATIVE = new Set(['lnk', 'exe', 'url', 'msi', 'appref-ms', 'scr', 'cpl', 'msc', 'bat', 'cmd']);
export const FileIcon = memo(function FileIcon({ entry: given, size = 20, className = '' }: { entry: Pick<Entry, 'name' | 'isDir'> & { path?: string; binReal?: string }; size?: number; className?: string }) {
  const win = useSettings((s) => s.winIcons);
  // Recycle Bin items are drawn from the stored copy (real thumbnails and folder previews) when Windows lets the app read it
  const entry = given.binReal ? { ...given, path: given.binReal } : given;
  const cat = catOf(entry);
  if (cat === 'folder') return win ? <FolderEntryIcon entry={entry} size={size} className={className} /> : <FolderIcon path={entry.path} size={size} className={className} />;
  const glyph = <Glyph entry={entry} cat={cat} size={size} className={className} />;
  if (win || OWN_NATIVE.has(extOf(entry.name))) return <NativeIcon entry={entry} size={size} className={className} fallback={glyph} waiting={win ? undefined : glyph} />;
  return glyph;
});

/** a folder with its own look (Customize folder) keeps it; every other folder uses the Windows folder icon */
function FolderEntryIcon({ entry, size, className }: { entry: Pick<Entry, 'name' | 'isDir'> & { path?: string }; size: number; className: string }) {
  const design = useSettings((s) => (entry.path ? s.folderStyles[pk(entry.path)] : undefined));
  if (design || !entry.path) return <FolderIcon path={entry.path} size={size} className={className} />;
  return <NativeIcon entry={entry} size={size} className={className} fallback={<FolderIcon path={entry.path} size={size} className={className} />} />;
}

/** Fluent outline glyph, tinted by file type (the fallback when Windows has no icon to give) */
function Glyph({ entry, cat, size, className }: { entry: Pick<Entry, 'name'>; cat: string; size: number; className: string }) {
  const lower = entry.name.toLowerCase();
  const gk = EXT_GLYPH[extOf(entry.name)] ?? (lower === 'dockerfile' ? 'Docker' : undefined);
  const glyph = gk ? GLYPHS[gk] : undefined;
  const big = size >= 40;
  if (glyph) return <svg viewBox={big ? '-3 -3 30 30' : '0 0 24 24'} width={size} height={size} aria-hidden className={`flex-none ${className}`} fill="none" stroke={glyph.c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{glyph.p.split('|').map((part, i) => <path key={i} d={part} />)}</svg>;
  const I = ICONS[cat] || File;
  if (big) return <span className={`inline-grid flex-none place-items-center ${className}`} style={{ width: size, height: size, color: `var(--k-${cat})` }}><I size={Math.round(size * 0.78)} /></span>;
  return <I size={size} className={className} style={{ color: `var(--k-${cat})` }} />;
}

/* Thumbnails and shell icons come from Rust (Windows shell, cached on disk). The queue is LIFO - what is on screen now is
   requested first - requests of rows that scrolled away are dropped, and results live in a small LRU so memory stays flat. */
const MAX_CACHE = 500;
const cache = new Map<string, string | null>();
/** forget decoded thumbnails and shell icons (the app is in the tray); they are read again from the disk cache when shown */
export const clearImageCache = () => cache.clear();
const remember = (k: string, v: string | null) => { cache.delete(k); cache.set(k, v); if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string); };
interface Job { run: () => void; dead: boolean }
const queue: Job[] = []; let running = 0;
const pump = () => { while (running < 6 && queue.length) { const j = queue.pop()!; if (j.dead) continue; running++; j.run(); } };
function requestImage(path: string, key: string, size: number, kind: 'thumb' | 'icon'): { promise: Promise<string | null>; cancel: () => void } {
  if (cache.has(key)) return { promise: Promise.resolve(cache.get(key)!), cancel: () => {} };
  let started = false; let resolveFn: (v: string | null) => void = () => {};
  const promise = new Promise<string | null>((r) => { resolveFn = r; });
  const job: Job = { dead: false, run: () => {
    started = true;
    api.getThumbnail(path, size, kind).then((p) => convertFileSrc(p)).catch(() => null).then((r) => { remember(key, r); resolveFn(r); }).finally(() => { running--; pump(); });
  } };
  queue.push(job); pump();
  return { promise, cancel: () => { if (!started) { job.dead = true; resolveFn(null); } } };
}

/** Files whose icon belongs to the file itself (programs, shortcuts); every other file shares the icon of its extension, which saves a lot of requests. */
const OWN_ICON = new Set(['exe', 'lnk', 'ico', 'url', 'msi', 'cpl', 'scr', 'appref-ms', 'cur']);
/** folders that Windows draws with their own icon (the rest share one) */
const SPECIAL_DIRS = new Set(['desktop', 'documents', 'downloads', 'music', 'pictures', 'videos', 'onedrive', 'favorites', 'links', 'contacts', 'saved games', 'searches', '3d objects']);
function NativeIcon({ entry, size, className, fallback, waiting }: { entry: Pick<Entry, 'name' | 'isDir'> & { path?: string }; size: number; className: string; fallback: React.ReactNode; waiting?: React.ReactNode }) {
  const px = size >= 72 ? 256 : size >= 40 ? 128 : size >= 24 ? 64 : 48;
  const ext = extOf(entry.name);
  const shared = entry.isDir ? !SPECIAL_DIRS.has(entry.name.toLowerCase()) : !OWN_ICON.has(ext);
  const key = shared ? `${entry.isDir ? '<dir>' : '.' + ext}|icon|${px}` : `${entry.path}|icon|${px}`;
  const [src, setSrc] = useState<string | null | undefined>(() => (entry.path ? cache.get(key) : null));
  useEffect(() => {
    if (!entry.path) { setSrc(null); return; }
    const hit = cache.get(key); if (hit !== undefined) { setSrc(hit); return; }
    setSrc(undefined);
    const r = requestImage(entry.path, key, px, 'icon'); let live = true;
    void r.promise.then((v) => { if (live) setSrc(v); });
    return () => { live = false; r.cancel(); };
  }, [entry.path, key, px]);
  if (src) return <img src={src} alt="" draggable={false} decoding="async" onError={() => { cache.set(key, null); setSrc(null); }} className={`flex-none object-contain ${className}`} style={{ width: size, height: size }} />;
  if (src === undefined) return waiting ? <>{waiting}</> : <span className="inline-block flex-none" style={{ width: size, height: size }} />;
  return <>{fallback}</>;
}

/** Shows a whole image inside its box: the size is worked out from the image's own proportions, so it is never cropped or zoomed
 *  (object-fit alone can be defeated by grid / flex layouts when the picture is taller than the box). */
function FitImage({ src, onError }: { src: string; onError: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => { setNat(null); }, [src]);
  useLayoutEffect(() => {
    const host = ref.current?.parentElement; if (!host) return;
    const upd = () => setBox((b) => (b && b.w === host.clientWidth && b.h === host.clientHeight ? b : { w: host.clientWidth, h: host.clientHeight }));
    upd(); const ro = new ResizeObserver(upd); ro.observe(host); return () => ro.disconnect();
  }, []);
  const k = nat && box ? Math.min(box.w / nat.w, box.h / nat.h, 2) : 0;
  return (
    <img ref={ref} src={src} alt="" decoding="async" draggable={false} onError={onError} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
      className={`rounded-[3px] shadow-[0_0_0_1px_var(--outline-variant),0_1px_3px_rgb(0_0_0/.18)] transition-opacity duration-200 ${k ? 'opacity-100' : 'opacity-0'}`}
      style={k && nat ? { width: Math.max(1, Math.round(nat.w * k)), height: Math.max(1, Math.round(nat.h * k)), maxWidth: 'none', maxHeight: 'none' } : { position: 'absolute', width: 1, height: 1 }} />
  );
}

/** Thumbnail with graceful fallback to the file-type icon. */
export const Thumb = memo(function Thumb({ entry: given, size, iconSize, big, enabled }: { entry: Entry; size: number; iconSize: number; big?: boolean; enabled: boolean }) {
  const entry = given.binReal ? { ...given, path: given.binReal } : given; // Recycle Bin: thumbnail from the stored copy
  const inBin = entry.path.startsWith('::bin::');
  const raster = enabled && !inBin && isRaster(entry);
  const svg = enabled && !inBin && isSvg(entry) && entry.size < 4 * 1024 * 1024;
  const key = `${entry.path}|${entry.modified}|${size}`;
  const [src, setSrc] = useState<string | null>(() => cache.get(key) ?? null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true; setBad(false);
    if (svg) { setSrc(convertFileSrc(entry.path)); return; }
    if (!raster) { setSrc(null); return; }
    const hit = cache.get(key);
    if (hit !== undefined) { setSrc(hit); return; }
    setSrc(null);
    const r = requestImage(entry.path, key, size, 'thumb');
    void r.promise.then((v) => { if (live) setSrc(v || (big && entry.size < 6 * 1024 * 1024 && /\.(png|jpe?g|gif|webp|bmp)$/i.test(entry.name) ? convertFileSrc(entry.path) : null)); });
    return () => { live = false; r.cancel(); };
  }, [entry.path, key, raster, svg, size, big]);
  if (src && !bad) return <FitImage src={src} onError={() => setBad(true)} />;
  return <FileIcon entry={entry} size={iconSize} />;
});
