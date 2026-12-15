import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ExternalLink, X, ZoomIn, ZoomOut, Fit, RotateLeft, RotateCw, FlipH, FlipV, Crop, ImageEdit, Brightness, Contrast, Palette, Save, SaveCopy, Undo2, Check, Play, Pause, Volume, VolumeOff, FullScreen, ExitFullScreen, FileQuestion } from '../../lib/icons';
import { closeModal, openModal, toast, useUI } from '../../store/ui';
import { useT } from '../../lib/i18n';
import { api, convertFileSrc } from '../../lib/api';
import type { Entry } from '../../lib/types';
import { previewKind } from '../../lib/fileTypes';
import { getView, refresh, useExplorer } from '../../store/explorer';
import { IconButton } from '../ui/Buttons';
import { Slider } from '../ui/Slider';
import { baseName, extOf } from '../../lib/paths';

/* Built-in viewer: pictures (zoom, pan, rotate, flip, crop, brightness / contrast / saturation, save) and video (own Fluent controls).
   Edits are made on a canvas at the picture's real size and written back through the Rust side, so nothing leaves the PC. */

interface Adj { b: number; c: number; s: number }
const NO_ADJ: Adj = { b: 0, c: 0, s: 0 };
const filterOf = (a: Adj) => `brightness(${1 + a.b / 100}) contrast(${1 + a.c / 100}) saturate(${1 + a.s / 100})`;
interface Rect { x: number; y: number; w: number; h: number }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif' };
const b64ToBlob = (b64: string, type: string) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
async function blobToB64(b: Blob): Promise<string> {
  const u = new Uint8Array(await b.arrayBuffer()); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** zoom + pan stage: children are laid out at their natural size and scaled around the middle */
function Stage({ w, h, children, onZoom, zoomRef, locked, hidden }: { w: number; h: number; hidden?: boolean; children: React.ReactNode; onZoom?: (z: number) => void; zoomRef?: React.MutableRefObject<{ fit: (animate?: boolean) => void; set: (z: number) => void; by: (k: number) => void; z: number } | null>; locked?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1); const [p, setP] = useState({ x: 0, y: 0 }); const [anim, setAnim] = useState(true);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const fitZ = useCallback(() => { const r = box.current?.getBoundingClientRect(); if (!r || !w || !h) return 1; return Math.min(1, (r.width - 48) / w, (r.height - 48) / h); }, [w, h]);
  const fit = useCallback((animate = true) => { setAnim(animate); setZ(fitZ()); setP({ x: 0, y: 0 }); }, [fitZ]);
  useEffect(() => { fit(false); }, [fit, w, h]); // a new picture is placed at once, never zoomed from a wrong size
  useEffect(() => { onZoom?.(z); }, [z, onZoom]);
  const apply = useCallback((nz: number, m?: { x: number; y: number }) => {
    setAnim(false); const z2 = clamp(nz, 0.05, 16);
    setZ((cur) => { setP((pp) => (m ? { x: m.x - (m.x - pp.x) * (z2 / cur), y: m.y - (m.y - pp.y) * (z2 / cur) } : pp)); return z2; });
  }, []);
  useEffect(() => { if (zoomRef) zoomRef.current = { fit: (a) => fit(a), set: (v) => { setAnim(true); setZ(clamp(v, 0.05, 16)); setP({ x: 0, y: 0 }); }, by: (k) => { setAnim(true); setZ((c) => clamp(c * k, 0.05, 16)); }, z }; });
  const rel = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  return (
    <div ref={box} className="relative size-full touch-none overflow-hidden" style={{ cursor: locked ? 'crosshair' : drag.current ? 'grabbing' : 'grab' }}
      onWheel={(e) => apply(z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), rel(e))}
      onPointerDown={(e) => { if (locked || e.button !== 0) return; drag.current = { x: e.clientX, y: e.clientY, ox: p.x, oy: p.y }; setAnim(false); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (d) setP({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }); }}
      onPointerUp={() => { drag.current = null; }}
      onDoubleClick={() => { if (!locked) { setAnim(true); if (Math.abs(z - 1) < 0.01) fit(true); else { setZ(1); setP({ x: 0, y: 0 }); } } }}>
      <div className="absolute top-1/2 left-1/2" style={{ width: w, height: h, transform: `translate(-50%,-50%) translate(${p.x}px,${p.y}px) scale(${z})`, opacity: hidden ? 0 : 1, transition: anim ? 'transform var(--dur-normal) var(--ease-decel), opacity var(--dur-fast) linear' : 'opacity var(--dur-fast) linear', willChange: 'transform' }}>{children}</div>
    </div>
  );
}

function ImageView({ e, editing, onDirty, saveRef, onSaved }: { e: Entry; editing: boolean; onDirty: (d: boolean) => void; saveRef: React.MutableRefObject<((copy: boolean) => Promise<void>) | null>; onSaved: () => void }) {
  const t = useT();
  const [nat, setNat] = useState({ w: 0, h: 0 }); const [bust, setBust] = useState(0);
  const src = convertFileSrc(e.path) + (bust ? `?v=${bust}` : '');
  const zr = useRef<{ fit: (animate?: boolean) => void; set: (z: number) => void; by: (k: number) => void; z: number } | null>(null); const [zoom, setZoom] = useState(1);
  // ---- edit state: pixels live in `base` (rotate / flip / crop change them); sliders are applied on save
  const base = useRef<HTMLCanvasElement | null>(null); const hist = useRef<HTMLCanvasElement[]>([]);
  const view = useRef<HTMLCanvasElement>(null);
  const [ver, setVer] = useState(0); const [adj, setAdj] = useState<Adj>(NO_ADJ); const [loading, setLoading] = useState(false); const [bad, setBad] = useState(false);
  const [crop, setCrop] = useState<Rect | null>(null); const [cropOn, setCropOn] = useState(false); const [ratio, setRatio] = useState<number | null>(null);
  const edited = ver > 0 || adj.b !== 0 || adj.c !== 0 || adj.s !== 0;
  useEffect(() => { onDirty(editing && edited); }, [editing, edited, onDirty]);
  // enter edit mode: read the file into a canvas
  useEffect(() => {
    if (!editing) { base.current = null; hist.current = []; setVer(0); setAdj(NO_ADJ); setCrop(null); setCropOn(false); return; }
    let live = true; setLoading(true); setBad(false);
    (async () => {
      try {
        const b64 = await api.readFileB64(e.path); const ext = extOf(e.name);
        const url = URL.createObjectURL(b64ToBlob(b64, MIME[ext] || 'image/png'));
        const img = new Image(); img.src = url; await img.decode(); URL.revokeObjectURL(url);
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d')!.drawImage(img, 0, 0);
        if (live) { base.current = c; hist.current = []; setNat({ w: c.width, h: c.height }); setVer(0); setLoading(false); }
      } catch { if (live) { setBad(true); setLoading(false); } }
    })();
    return () => { live = false; };
  }, [editing, e.path, e.name]);
  useEffect(() => { // paint `base` into the visible canvas
    const c = view.current, b = base.current; if (!editing || !c || !b) return;
    c.width = b.width; c.height = b.height; c.getContext('2d')!.drawImage(b, 0, 0);
  }, [editing, ver, loading]);
  const commit = (next: HTMLCanvasElement) => { if (base.current) { hist.current.push(base.current); if (hist.current.length > 8) hist.current.shift(); } base.current = next; setNat({ w: next.width, h: next.height }); setCrop(null); setVer((v) => v + 1); };
  const rotate = (dir: 1 | -1) => { const b = base.current; if (!b) return; const n = document.createElement('canvas'); n.width = b.height; n.height = b.width; const x = n.getContext('2d')!; x.translate(n.width / 2, n.height / 2); x.rotate((dir * Math.PI) / 2); x.drawImage(b, -b.width / 2, -b.height / 2); commit(n); };
  const flip = (h: boolean) => { const b = base.current; if (!b) return; const n = document.createElement('canvas'); n.width = b.width; n.height = b.height; const x = n.getContext('2d')!; x.translate(h ? n.width : 0, h ? 0 : n.height); x.scale(h ? -1 : 1, h ? 1 : -1); x.drawImage(b, 0, 0); commit(n); };
  const applyCrop = () => { const b = base.current; if (!b || !crop || crop.w < 2 || crop.h < 2) return; const n = document.createElement('canvas'); n.width = Math.round(crop.w); n.height = Math.round(crop.h); n.getContext('2d')!.drawImage(b, -Math.round(crop.x), -Math.round(crop.y)); setCropOn(false); commit(n); };
  const undo = () => { const prev = hist.current.pop(); if (prev) { base.current = prev; setNat({ w: prev.width, h: prev.height }); setCrop(null); setVer((v) => Math.max(0, v - 1)); } };
  const reset = () => { if (hist.current.length) { base.current = hist.current[0]; hist.current = []; setNat({ w: base.current.width, h: base.current.height }); } setVer(0); setAdj(NO_ADJ); setCrop(null); setCropOn(false); };
  // ---- crop box (natural pixel coordinates)
  const wrap = useRef<HTMLDivElement>(null);
  const toNat = (ev: { clientX: number; clientY: number }) => { const r = wrap.current!.getBoundingClientRect(); return { x: ((ev.clientX - r.left) / r.width) * nat.w, y: ((ev.clientY - r.top) / r.height) * nat.h }; };
  const cropDown = (ev: React.PointerEvent) => {
    if (!cropOn || ev.button !== 0) return; ev.stopPropagation(); (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const s = toNat(ev); const tol = 14 / Math.max(zoom, 0.05);
    const cur = crop; let mode: 'new' | 'move' | string = 'new';
    if (cur) {
      const near = (a: number, b: number) => Math.abs(a - b) < tol;
      const L = near(s.x, cur.x), R = near(s.x, cur.x + cur.w), T = near(s.y, cur.y), B = near(s.y, cur.y + cur.h);
      const inX = s.x > cur.x - tol && s.x < cur.x + cur.w + tol, inY = s.y > cur.y - tol && s.y < cur.y + cur.h + tol;
      if (inX && inY && (L || R || T || B)) mode = (T ? 'n' : B ? 's' : '') + (L ? 'w' : R ? 'e' : '');
      else if (s.x > cur.x && s.x < cur.x + cur.w && s.y > cur.y && s.y < cur.y + cur.h) mode = 'move';
    }
    const start = cur ? { ...cur } : null; const o = { x: clamp(s.x, 0, nat.w), y: clamp(s.y, 0, nat.h) };
    const mv = (m: PointerEvent) => {
      const p = toNat(m); const px = clamp(p.x, 0, nat.w), py = clamp(p.y, 0, nat.h);
      if (mode === 'new') {
        let w = px - o.x, h = py - o.y;
        if (ratio) { const sg = h < 0 ? -1 : 1; h = sg * Math.abs(w) / ratio; }
        let x = w < 0 ? o.x + w : o.x, y = h < 0 ? o.y + h : o.y; let ww = Math.abs(w), hh = Math.abs(h);
        if (y < 0) { hh += y; y = 0; } if (y + hh > nat.h) hh = nat.h - y; if (x < 0) { ww += x; x = 0; } if (x + ww > nat.w) ww = nat.w - x;
        setCrop({ x, y, w: ww, h: hh });
      } else if (mode === 'move' && start) {
        setCrop({ ...start, x: clamp(start.x + (px - o.x), 0, nat.w - start.w), y: clamp(start.y + (py - o.y), 0, nat.h - start.h) });
      } else if (start) {
        let { x, y, w, h } = start; const r = x + w, bt = y + h;
        if (mode.includes('w')) { x = Math.min(px, r - 8); w = r - x; } if (mode.includes('e')) w = Math.max(8, px - x);
        if (mode.includes('n')) { y = Math.min(py, bt - 8); h = bt - y; } if (mode.includes('s')) h = Math.max(8, py - y);
        if (ratio) { h = w / ratio; if (y + h > nat.h) { h = nat.h - y; w = h * ratio; } }
        setCrop({ x, y, w, h });
      }
    };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); setCrop((c) => (c && (c.w < 4 || c.h < 4) ? null : c)); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  const pickRatio = (r: number | null) => { setRatio(r); if (r && crop) setCrop({ ...crop, h: Math.min(nat.h - crop.y, crop.w / r) }); };
  // ---- save
  const save = useCallback(async (asCopy: boolean) => {
    const b = base.current; if (!b) return;
    try {
      const ext = extOf(e.name); const canWrite = ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
      const out = document.createElement('canvas'); out.width = b.width; out.height = b.height; const x = out.getContext('2d')!; x.filter = filterOf(adj); x.drawImage(b, 0, 0);
      const type = canWrite ? MIME[ext] : 'image/png';
      const blob: Blob | null = await new Promise((r) => out.toBlob(r, type, 0.93)); if (!blob) throw new Error('encode');
      const dir = e.path.slice(0, e.path.length - e.name.length); const stem = e.name.replace(/\.[^.]+$/, ''); const outExt = canWrite ? ext : 'png';
      let target = e.path;
      if (asCopy || !canWrite) {
        let n = 0; let cand = '';
        do { cand = `${dir}${stem} (edited${n ? ' ' + (n + 1) : ''}).${outExt}`; n++; } while ((await api.pathsExist([cand]))[0] && n < 50);
        target = cand;
      }
      await api.writeFileB64(target, await blobToB64(blob));
      toast(target === e.path ? t('viewer.saved') : t('viewer.savedCopy', { name: baseName(target) }), 'success');
      void refresh(useExplorer.getState().activePane);
      if (target === e.path) { base.current = null; hist.current = []; setVer(0); setAdj(NO_ADJ); setBust(Date.now()); onSaved(); }
    } catch { toast(t('viewer.saveFail'), 'error'); }
  }, [adj, e, t, onSaved]);
  useEffect(() => { saveRef.current = save; return () => { saveRef.current = null; }; }, [save, saveRef]);
  const ready = editing ? !!base.current && !loading : true;

  return (
    <div className="flex size-full">
      <div className="relative min-w-0 flex-1">
        {bad && <div className="grid size-full place-items-center text-white/80"><div className="text-center"><FileQuestion className="mx-auto mb-3 size-12 opacity-70" />{t('viewer.imgFail')}</div></div>}
        {!bad && (!editing || ready) && (
          <Stage w={nat.w || 1} h={nat.h || 1} onZoom={setZoom} zoomRef={zr} locked={cropOn} hidden={!nat.w}>
            <div ref={wrap} className="relative size-full" onPointerDown={cropDown}>
              {editing
                ? <canvas ref={view} className="size-full" style={{ filter: filterOf(adj), imageRendering: zoom > 3 ? 'pixelated' : 'auto' }} />
                : <img key={src} src={src} alt="" draggable={false} className="size-full select-none" decoding="async" onLoad={(ev) => setNat({ w: ev.currentTarget.naturalWidth, h: ev.currentTarget.naturalHeight })} onError={() => setBad(true)} style={{ imageRendering: zoom > 3 ? 'pixelated' : 'auto' }} />}
              {editing && cropOn && (
                <div className="absolute inset-0">
                  {crop && <div className="absolute border-2 border-white" style={{ left: `${(crop.x / nat.w) * 100}%`, top: `${(crop.y / nat.h) * 100}%`, width: `${(crop.w / nat.w) * 100}%`, height: `${(crop.h / nat.h) * 100}%`, boxShadow: '0 0 0 9999px rgb(0 0 0 / .55)' }}>
                    {[1, 2].map((i) => <span key={'v' + i} className="absolute top-0 bottom-0 w-px bg-white/40" style={{ left: `${(i * 100) / 3}%` }} />)}
                    {[1, 2].map((i) => <span key={'h' + i} className="absolute right-0 left-0 h-px bg-white/40" style={{ top: `${(i * 100) / 3}%` }} />)}
                    {['0 0', '100% 0', '0 100%', '100% 100%'].map((c) => { const [l, tp] = c.split(' '); return <i key={c} className="absolute size-3 rounded-sm bg-white" style={{ left: l, top: tp, transform: 'translate(-50%,-50%)' }} />; })}
                  </div>}
                </div>)}
            </div>
          </Stage>)}
        {editing && loading && <div className="absolute inset-0 grid place-items-center"><div className="skeleton h-40 w-64 rounded-lg" /></div>}
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-white/10 bg-black/60 px-2 py-1 text-white backdrop-blur-md" onPointerDown={(ev) => ev.stopPropagation()}>
          <IconButton icon={ZoomOut} label={t('viewer.zoomOut')} side="top" small onClick={() => zr.current?.by(1 / 1.25)} className="!text-white" />
          <span className="w-12 text-center text-xs font-semibold tabular-nums">{Math.round(zoom * 100)}%</span>
          <IconButton icon={ZoomIn} label={t('viewer.zoomIn')} side="top" small onClick={() => zr.current?.by(1.25)} className="!text-white" />
          <IconButton icon={Fit} label={t('viewer.fit')} side="top" small onClick={() => zr.current?.fit(true)} className="!text-white" />
          <button type="button" className="btn !h-7 !px-2 !text-white" onClick={() => zr.current?.set(1)}>100%</button>
        </div>
      </div>
      {editing && (
        <aside className="flex w-72 flex-none flex-col gap-4 overflow-y-auto border-l border-white/10 bg-[#1f1f1f] p-4 text-white anim-slide" onPointerDown={(ev) => ev.stopPropagation()}>
          <section>
            <h3 className="mb-2 text-xs font-semibold text-white/60">{t('viewer.transform')}</h3>
            <div className="flex gap-1">
              <IconButton icon={RotateLeft} label={t('viewer.rotateL')} side="bottom" onClick={() => rotate(-1)} className="!text-white" disabled={!ready} />
              <IconButton icon={RotateCw} label={t('viewer.rotateR')} side="bottom" onClick={() => rotate(1)} className="!text-white" disabled={!ready} />
              <IconButton icon={FlipH} label={t('viewer.flipH')} side="bottom" onClick={() => flip(true)} className="!text-white" disabled={!ready} />
              <IconButton icon={FlipV} label={t('viewer.flipV')} side="bottom" onClick={() => flip(false)} className="!text-white" disabled={!ready} />
              <IconButton icon={Crop} label={t('viewer.crop')} side="bottom" on={cropOn} onClick={() => { setCropOn((v) => !v); setCrop(null); }} className="!text-white" disabled={!ready} />
              <IconButton icon={Undo2} label={t('viewer.undo')} side="bottom" onClick={undo} className="!text-white" disabled={!ready || !hist.current.length} />
            </div>
            {cropOn && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {([['free', null], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]] as [string, number | null][]).map(([l, r]) => (
                  <button key={l} type="button" onClick={() => pickRatio(r)} className={`btn !h-7 !px-2.5 ${ratio === r ? '!bg-white/20' : ''}`}>{l === 'free' ? t('viewer.free') : l}</button>))}
                <button type="button" className="btn !h-8 w-full !bg-[var(--primary)] !text-[var(--on-primary)]" disabled={!crop} onClick={applyCrop}><Check className="size-4" />{t('viewer.cropApply')}</button>
              </div>)}
          </section>
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-white/60">{t('viewer.adjust')}</h3>
            {([['b', Brightness, 'viewer.brightness'], ['c', Contrast, 'viewer.contrast'], ['s', Palette, 'viewer.saturation']] as const).map(([k, Ic, key]) => (
              <div key={k}>
                <div className="mb-1 flex items-center gap-2 text-sm"><Ic className="size-4 opacity-70" />{t(key)}</div>
                <Slider value={adj[k]} min={-100} max={100} onChange={(v) => setAdj((a) => ({ ...a, [k]: v }))} label={t(key)} width={240} />
              </div>))}
          </section>
          <div className="mt-auto flex flex-col gap-2">
            <button type="button" className="btn !h-9" onClick={reset} disabled={!edited}>{t('viewer.reset')}</button>
            <button type="button" className="btn !h-9 !bg-[var(--primary)] !text-[var(--on-primary)]" onClick={() => void save(false)} disabled={!edited}><Save className="size-4" />{t('viewer.save')}</button>
            <button type="button" className="btn !h-9" onClick={() => void save(true)} disabled={!edited}><SaveCopy className="size-4" />{t('viewer.saveCopy')}</button>
          </div>
        </aside>)}
    </div>
  );
}

const fmtTime = (s: number) => { if (!isFinite(s)) return '0:00'; const m = Math.floor(s / 60), x = Math.floor(s % 60); const h = Math.floor(m / 60); return h ? `${h}:${String(m % 60).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function VideoView({ e, onOpenExternal }: { e: Entry; onOpenExternal: () => void }) {
  const t = useT(); const v = useRef<HTMLVideoElement>(null); const box = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false); const [cur, setCur] = useState(0); const [dur, setDur] = useState(0); const [buf, setBuf] = useState(0);
  const [vol, setVol] = useState(() => Number(localStorage.getItem('fluent-file.vol') ?? 1)); const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1); const [full, setFull] = useState(false); const [idle, setIdle] = useState(false); const [bad, setBad] = useState(false);
  const timer = useRef(0);
  const wake = () => { setIdle(false); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setIdle(true), 2600); };
  useEffect(() => { wake(); return () => window.clearTimeout(timer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setBad(false); setCur(0); setDur(0); }, [e.path]);
  useEffect(() => { if (v.current) { v.current.volume = vol; v.current.muted = muted; v.current.playbackRate = rate; } try { localStorage.setItem('fluent-file.vol', String(vol)); } catch { /* ignore */ } }, [vol, muted, rate]);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const toggle = () => { const el = v.current; if (!el) return; if (el.paused) void el.play().catch(() => {}); else el.pause(); };
  const seek = (d: number) => { const el = v.current; if (el) el.currentTime = clamp(el.currentTime + d, 0, el.duration || 0); wake(); };
  const fs = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen?.(); };
  useEffect(() => { // keys that belong to the player
    const h = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return; const k = ev.key.toLowerCase();
      if (k === ' ' || k === 'k') { ev.preventDefault(); ev.stopPropagation(); toggle(); wake(); }
      else if (k === 'arrowright' && !ev.shiftKey) { ev.preventDefault(); ev.stopPropagation(); seek(5); }
      else if (k === 'arrowleft' && !ev.shiftKey) { ev.preventDefault(); ev.stopPropagation(); seek(-5); }
      else if (k === 'j') seek(-10); else if (k === 'l') seek(10);
      else if (k === 'arrowup') { ev.preventDefault(); ev.stopPropagation(); setMuted(false); setVol((x) => clamp(+(x + 0.05).toFixed(2), 0, 1)); wake(); }
      else if (k === 'arrowdown') { ev.preventDefault(); ev.stopPropagation(); setVol((x) => clamp(+(x - 0.05).toFixed(2), 0, 1)); wake(); }
      else if (k === 'm') setMuted((m) => !m); else if (k === 'f') fs();
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  }, []);
  const src = convertFileSrc(e.path);
  return (
    <div ref={box} className={`relative size-full bg-black ${idle && playing ? 'cursor-none' : ''}`} onPointerMove={wake}>
      {bad
        ? <div className="grid size-full place-items-center text-white"><div className="text-center"><FileQuestion className="mx-auto mb-3 size-12 opacity-70" /><p className="mb-4">{t('viewer.videoFail')}</p><button type="button" className="btn" onClick={onOpenExternal}><ExternalLink className="size-4" />{t('cmd.open')}</button></div></div>
        : <video ref={v} key={src} src={src} autoPlay preload="auto" playsInline className="size-full object-contain" onClick={toggle} onDoubleClick={fs}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setBad(true)}
            onTimeUpdate={(ev) => setCur(ev.currentTarget.currentTime)} onLoadedMetadata={(ev) => setDur(ev.currentTarget.duration)}
            onProgress={(ev) => { const b = ev.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }} />}
      {!bad && (
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pt-10 pb-3 text-white transition-opacity duration-200 ${idle && playing ? 'pointer-events-none opacity-0' : 'opacity-100'}`} onPointerDown={(ev) => ev.stopPropagation()}>
          <input type="range" className="f-range w-full" min={0} max={dur || 1} step={0.1} value={cur} aria-label={t('viewer.seek')} style={{ ['--p' as string]: `${dur ? (cur / dur) * 100 : 0}%`, ['--b' as string]: `${dur ? (buf / dur) * 100 : 0}%` }}
            onChange={(ev) => { if (v.current) v.current.currentTime = Number(ev.target.value); setCur(Number(ev.target.value)); }} />
          <div className="mt-1 flex items-center gap-1">
            <IconButton icon={playing ? Pause : Play} label={playing ? t('viewer.pause') : t('viewer.play')} kbd="Space" side="top" onClick={toggle} className="!text-white" />
            <button type="button" className="btn !h-8 !px-2 !text-white" onClick={() => seek(-10)} aria-label="-10s">−10s</button>
            <button type="button" className="btn !h-8 !px-2 !text-white" onClick={() => seek(10)} aria-label="+10s">+10s</button>
            <span className="mx-2 text-xs tabular-nums">{fmtTime(cur)} / {fmtTime(dur)}</span>
            <span className="flex-1" />
            <IconButton icon={muted || vol === 0 ? VolumeOff : Volume} label={t('viewer.mute')} kbd="M" side="top" onClick={() => setMuted((m) => !m)} className="!text-white" />
            <input type="range" className="f-range w-24" min={0} max={1} step={0.05} value={muted ? 0 : vol} aria-label={t('viewer.volume')} style={{ ['--p' as string]: `${(muted ? 0 : vol) * 100}%` }} onChange={(ev) => { setMuted(false); setVol(Number(ev.target.value)); }} />
            <select aria-label={t('viewer.speed')} value={rate} onChange={(ev) => setRate(Number(ev.target.value))} className="mx-1 h-8 rounded-md border border-white/15 bg-black/40 px-2 text-xs text-white">{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
            <IconButton icon={full ? ExitFullScreen : FullScreen} label={t('viewer.fullscreen')} kbd="F" side="top" onClick={fs} className="!text-white" />
          </div>
        </div>)}
    </div>
  );
}

/** The viewer: opens images and videos from the file list (Enter / double-click). ← → browse the folder, Esc closes. */
export function Viewer() {
  const t = useT(); const e = useUI((s) => s.modals.viewer) as Entry | undefined; const id = useExplorer((s) => s.activePane);
  const list = useMemo(() => (e ? getView(id).list.filter((x) => { const k = previewKind(x); return !x.isDir && (k === 'img' || k === 'vid'); }) : []), [e, id]);
  const idx = e ? list.findIndex((x) => x.path === e.path) : -1;
  const [editing, setEditing] = useState(false); const [dirty, setDirty] = useState(false);
  const saveRef = useRef<((copy: boolean) => Promise<void>) | null>(null); const warned = useRef(0);
  useEffect(() => { setEditing(false); setDirty(false); }, [e?.path]);
  /** leaving with unsaved edits needs a second try within 3 s */
  const guard = (fn: () => void) => { if (!dirty || Date.now() - warned.current < 3000) { fn(); return; } warned.current = Date.now(); toast(t('viewer.dirty'), 'warning'); };
  const go = (d: number) => guard(() => { if (list.length > 1 && idx >= 0) openModal('viewer', list[(idx + d + list.length) % list.length]); });
  const close = () => guard(() => closeModal('viewer'));
  const k = e ? previewKind(e) : 'none';
  useEffect(() => { // warm the cache with the next and previous picture so browsing is instant
    if (idx < 0 || list.length < 2) return;
    for (const d of [1, -1]) { const n = list[(idx + d + list.length) % list.length]; if (previewKind(n) === 'img') new Image().src = convertFileSrc(n.path); }
  }, [idx, list]);
  useEffect(() => {
    if (!e) return;
    const h = (ev: KeyboardEvent) => {
      const typing = (ev.target as HTMLElement | null)?.closest?.('input[type=text],textarea');
      if (typing) return;
      if (ev.key === 'Escape') { if (document.fullscreenElement) return; ev.preventDefault(); ev.stopPropagation(); close(); }
      else if ((ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') && k === 'img') { ev.preventDefault(); ev.stopPropagation(); go(ev.key === 'ArrowRight' ? 1 : -1); }
      else if ((ev.key === 'PageDown' || ev.key === 'PageUp')) { ev.preventDefault(); go(ev.key === 'PageDown' ? 1 : -1); }
      else if (ev.ctrlKey && ev.key.toLowerCase() === 's' && editing) { ev.preventDefault(); void saveRef.current?.(false); }
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  });
  if (!e) return null;
  const openExt = () => { closeModal('viewer'); void api.openItem(e.path).catch(() => {}); };
  return createPortal(
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#161616] text-white anim-fade" role="dialog" aria-modal="true" aria-label={e.name}>
      <header className="flex flex-none items-center gap-1 border-b border-white/8 px-4 py-2">
        <span className="min-w-0 flex-1 truncate text-base font-semibold">{e.name}</span>
        {list.length > 1 && <span className="mr-2 text-xs text-white/60">{idx + 1} / {list.length}</span>}
        {k === 'img' && <IconButton icon={ImageEdit} label={t('viewer.edit')} on={editing} onClick={() => { if (editing) guard(() => setEditing(false)); else setEditing(true); }} className="!text-white" />}
        <IconButton icon={ExternalLink} label={t('cmd.open')} onClick={openExt} className="!text-white" />
        <IconButton icon={X} label={t('common.close')} kbd="Esc" onClick={close} className="!text-white" />
      </header>
      <div className="relative min-h-0 flex-1">
        <div key={e.path + (editing ? 'e' : '')} className="size-full animate-[fade-in_var(--dur-faster)_linear]">
          {k === 'img' && <ImageView e={e} editing={editing} onDirty={setDirty} saveRef={saveRef} onSaved={() => setDirty(false)} />}
          {k === 'vid' && <VideoView e={e} onOpenExternal={openExt} />}
        </div>
        {list.length > 1 && !editing && <>
          <button type="button" aria-label={t('viewer.prev')} onClick={() => go(-1)} className="ibtn ripple absolute top-1/2 left-3 !size-10 -translate-y-1/2 !rounded-full bg-white/10 !text-white"><ChevronLeft /></button>
          <button type="button" aria-label={t('viewer.next')} onClick={() => go(1)} className="ibtn ripple absolute top-1/2 right-3 !size-10 -translate-y-1/2 !rounded-full bg-white/10 !text-white"><ChevronRight /></button></>}
      </div>
    </div>, document.body);
}
