import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BrokenImage, ChevronLeft, ChevronRight, Crop, ExternalLink, Flip, Forward10, FilterNone, FitScreen, Fullscreen, FullscreenExit, Loop, Pause, Pencil, Play, Replay10, RotateCcw, RotateLeft, RotateRight, Save, Speed, Tune, VolumeDown, VolumeOff, VolumeUp, X, ZoomIn, ZoomOut } from '../../lib/icons';
import { closeModal, openModal, toast, useUI } from '../../store/ui';
import { useT } from '../../lib/i18n';
import { api, convertFileSrc } from '../../lib/api';
import type { Entry } from '../../lib/types';
import { viewerKind } from '../../lib/fileTypes';
import { confirmDialog, errText, getView, refresh, useExplorer } from '../../store/explorer';
import { extOf } from '../../lib/paths';
import { useSettings } from '../../store/settings';
import { Slider } from '../ui/Slider';
import { IconButton } from '../ui/Buttons';

/* ------------------------------------------------------------------ image: view */
/* The viewer sits on a dark scrim and never uses backdrop blur: blurring a picture or a playing video on every frame is what made it flicker. */
const GLASS = 'bg-[color-mix(in_oklab,var(--m-surface-container-high)_94%,transparent)] text-on-surface shadow-[var(--shadow-3)]';

/** shared geometry of an edit: rotation in quarter turns, screen-space flips, tone and an optional crop (fractions of the rotated image) */
interface Edit { rot: number; fx: boolean; fy: boolean; bright: number; contrast: number; sat: number; gray: number; sepia: number; crop: { x: number; y: number; w: number; h: number } | null }
const NEUTRAL: Edit = { rot: 0, fx: false, fy: false, bright: 100, contrast: 100, sat: 100, gray: 0, sepia: 0, crop: null };
const isNeutral = (e: Edit) => JSON.stringify(e) === JSON.stringify(NEUTRAL);

/** Draws the image with the edit applied (rotation, flips, tone). `maxDim` limits the preview size; the export uses the full resolution. */
function paint(cv: HTMLCanvasElement, img: HTMLImageElement, e: Edit, maxDim: number) {
  const swap = e.rot % 2 === 1; const iw = img.naturalWidth, ih = img.naturalHeight;
  const W = swap ? ih : iw, H = swap ? iw : ih; const k = Math.min(1, maxDim / Math.max(W, H));
  cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(H * k));
  const g = cv.getContext('2d'); if (!g) return;
  g.save(); g.filter = `brightness(${e.bright}%) contrast(${e.contrast}%) saturate(${e.sat}%) grayscale(${e.gray}%) sepia(${e.sepia}%)`;
  g.translate(cv.width / 2, cv.height / 2); g.scale(e.fx ? -1 : 1, e.fy ? -1 : 1); g.rotate((e.rot * Math.PI) / 2);
  g.drawImage(img, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k); g.restore();
}

type Handle = 'new' | 'move' | 'tl' | 'tr' | 'bl' | 'br';
/** crop rectangle over the preview: drag a new one, move it, or pull a corner; `ratio` (w / h in pixels, 0 = free) keeps the proportions */
function CropOverlay({ crop, onChange, ratio, aspect }: { crop: Edit['crop']; onChange: (c: Edit['crop']) => void; ratio: number; aspect: number }) {
  const ref = useRef<HTMLDivElement>(null); const st = useRef<{ h: Handle; sx: number; sy: number; r: NonNullable<Edit['crop']> } | null>(null);
  const pt = (ev: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height)) }; };
  const fit = (x0: number, y0: number, x1: number, y1: number) => { // rectangle from two corners, kept inside the image and, when locked, at the ratio
    let w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    if (ratio) { h = (w * aspect) / ratio; const room = y1 >= y0 ? 1 - y0 : y0; if (h > room) { h = room; w = (h * ratio) / aspect; } }
    return { x: x1 >= x0 ? x0 : x0 - w, y: y1 >= y0 ? y0 : y0 - h, w, h };
  };
  const down = (ev: React.PointerEvent) => {
    const p = pt(ev); const t = ev.target as HTMLElement; const h = (t.dataset.h as Handle | undefined) ?? 'new';
    st.current = { h, sx: p.x, sy: p.y, r: crop ?? { x: p.x, y: p.y, w: 0, h: 0 } }; (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); ev.stopPropagation();
  };
  const move = (ev: React.PointerEvent) => {
    const s = st.current; if (!s) return; const p = pt(ev); const r = s.r;
    if (s.h === 'new') onChange(fit(s.sx, s.sy, p.x, p.y));
    else if (s.h === 'move') onChange({ ...r, x: Math.min(1 - r.w, Math.max(0, r.x + p.x - s.sx)), y: Math.min(1 - r.h, Math.max(0, r.y + p.y - s.sy)) });
    else { const fx = s.h.endsWith('l') ? r.x + r.w : r.x, fy = s.h.startsWith('t') ? r.y + r.h : r.y; onChange(fit(fx, fy, p.x, p.y)); }
  };
  const up = () => { st.current = null; if (crop && (crop.w < 0.02 || crop.h < 0.02)) onChange(null); };
  const c = crop;
  return (
    <div ref={ref} className="absolute inset-0 cursor-crosshair touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up}>
      {c && <>
        <div className="pointer-events-none absolute inset-0 bg-black/55" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${c.x * 100}% ${c.y * 100}%,${c.x * 100}% ${(c.y + c.h) * 100}%,${(c.x + c.w) * 100}% ${(c.y + c.h) * 100}%,${(c.x + c.w) * 100}% ${c.y * 100}%,${c.x * 100}% ${c.y * 100}%)` }} />
        <div data-h="move" className="absolute cursor-move rounded-sm outline-2 outline-white" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }}>
          <div className="pointer-events-none absolute inset-0 [background:linear-gradient(#fff6,#fff6)_33.3%_0/1px_100%_no-repeat,linear-gradient(#fff6,#fff6)_66.6%_0/1px_100%_no-repeat,linear-gradient(#fff6,#fff6)_0_33.3%/100%_1px_no-repeat,linear-gradient(#fff6,#fff6)_0_66.6%/100%_1px_no-repeat]" />
          {(['tl', 'tr', 'bl', 'br'] as const).map((h) => <span key={h} data-h={h} className={`absolute size-4 rounded-full bg-primary ring-2 ring-white ${h[0] === 't' ? '-top-2' : '-bottom-2'} ${h[1] === 'l' ? '-left-2' : '-right-2'} ${h === 'tl' || h === 'br' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}`} />)}
        </div>
      </>}
    </div>
  );
}

const ASPECTS: { id: string; label: string; r: number }[] = [{ id: 'free', label: 'Free', r: 0 }, { id: '1', label: '1:1', r: 1 }, { id: '4:3', label: '4:3', r: 4 / 3 }, { id: '3:2', label: '3:2', r: 3 / 2 }, { id: '16:9', label: '16:9', r: 16 / 9 }];
const FILTERS: { id: string; en: string; vi: string; p: Partial<Edit> }[] = [
  { id: 'none', en: 'Original', vi: 'Gốc', p: { gray: 0, sepia: 0, sat: 100, contrast: 100, bright: 100 } }, { id: 'mono', en: 'Mono', vi: 'Đơn sắc', p: { gray: 100, sepia: 0, sat: 100, contrast: 110, bright: 100 } },
  { id: 'warm', en: 'Warm', vi: 'Ấm', p: { gray: 0, sepia: 35, sat: 120, contrast: 105, bright: 104 } }, { id: 'vivid', en: 'Vivid', vi: 'Rực rỡ', p: { gray: 0, sepia: 0, sat: 150, contrast: 112, bright: 100 } },
  { id: 'fade', en: 'Fade', vi: 'Nhạt', p: { gray: 0, sepia: 10, sat: 80, contrast: 88, bright: 110 } }
];

function ImageStage({ e, src, onSaved }: { e: Entry; src: string; onSaved: (path: string) => void }) {
  const t = useT(); const lang = useSettings((s) => s.lang);
  const [z, setZ] = useState(1); const [smooth, setSmooth] = useState(false); const [nat, setNat] = useState<{ w: number; h: number } | null>(null); const [pan, setPan] = useState({ x: 0, y: 0 }); const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [editing, setEditing] = useState(false); const [ed, setEd] = useState<Edit>(NEUTRAL); const [tab, setTab] = useState<'adjust' | 'transform' | 'crop'>('adjust');
  const [aspect, setAspect] = useState('free'); const [img, setImg] = useState<HTMLImageElement | null>(null); const [busy, setBusy] = useState(false); const [bad, setBad] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null); const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => { const el = stage.current; if (!el) return; const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); setBox({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect(); }, [editing, img]);
  const viewRef = useRef<HTMLDivElement>(null); const [vbox, setVbox] = useState({ w: 0, h: 0 });
  useEffect(() => { const el = viewRef.current; if (!el) return; const ro = new ResizeObserver(() => setVbox({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); setVbox({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect(); }, [editing]);
  useEffect(() => { setZ(1); setPan({ x: 0, y: 0 }); setEditing(false); setEd(NEUTRAL); setImg(null); setBad(false); setNat(null); setSmooth(false); }, [src]);
  const zoom = (d: number, animate = false) => { setSmooth(animate); setZ((v) => Math.min(8, Math.max(0.2, +(v * d).toFixed(3)))); };

  // editing works on a data URL of the file: the asset protocol would taint the canvas and block exporting
  useEffect(() => {
    if (!editing || img) return; let live = true;
    void api.fileDataUrl(e.path).then((u) => { const i = new Image(); i.onload = () => live && setImg(i); i.onerror = () => { if (live) { toast(t('viewer.editFail'), 'error'); setEditing(false); } }; i.src = u; }).catch((err) => { if (live) { toast(errText(err), 'error'); setEditing(false); } });
    return () => { live = false; };
  }, [editing, img, e.path, t]);
  useEffect(() => { if (editing && img && cv.current) paint(cv.current, img, ed, 1800); }, [editing, img, ed]);

  const patch = (p: Partial<Edit>) => setEd((o) => ({ ...o, ...p }));
  const ratio = ASPECTS.find((a) => a.id === aspect)?.r ?? 0;
  const aspectNow = img ? (ed.rot % 2 ? img.naturalWidth / img.naturalHeight : img.naturalHeight / img.naturalWidth) : 1; // H / W of the rotated image
  const pickAspect = (id: string) => {
    setAspect(id); const r = ASPECTS.find((a) => a.id === id)!.r; if (!r || !img) return;
    const h = Math.min(1, 1 / (r * aspectNow)); const w = Math.min(1, (h * r) / aspectNow); patch({ crop: { x: (1 - w) / 2, y: (1 - h) / 2, w, h: (w * aspectNow) / r } });
  };
  const rotate = (d: number) => patch({ rot: (ed.rot + d + 4) % 4, crop: null });

  const save = async (copy: boolean) => {
    if (!img) return;
    if (!copy && !(await confirmDialog({ title: t('viewer.overwrite'), message: t('viewer.overwriteAsk', { name: e.name }), confirmLabel: t('viewer.save'), confirmIcon: Save, tone: 'warning', icon: Save }))) return;
    setBusy(true);
    try {
      const full = document.createElement('canvas'); paint(full, img, ed, Infinity); let out = full;
      if (ed.crop) { out = document.createElement('canvas'); const c = ed.crop; out.width = Math.max(1, Math.round(c.w * full.width)); out.height = Math.max(1, Math.round(c.h * full.height)); out.getContext('2d')!.drawImage(full, c.x * full.width, c.y * full.height, out.width, out.height, 0, 0, out.width, out.height); }
      const x = extOf(e.name); const mime = x === 'jpg' || x === 'jpeg' || x === 'jfif' ? 'image/jpeg' : x === 'webp' ? 'image/webp' : 'image/png';
      const url = out.toDataURL(mime, 0.93); const path = await api.saveImage(e.path, url, copy);
      toast(t(copy ? 'viewer.savedCopy' : 'viewer.saved'), 'success'); void refresh(useExplorer.getState().activePane); onSaved(path); setEditing(false); setEd(NEUTRAL); setImg(null);
    } catch (err) { toast(errText(err), 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="relative flex min-h-0 flex-1">
      <div ref={viewRef} className="relative min-w-0 flex-1 overflow-hidden"
        onWheel={(ev) => { if (!editing) zoom(ev.deltaY < 0 ? 1.12 : 1 / 1.12); }}
        onPointerDown={(ev) => { if (editing) return; setSmooth(false); drag.current = { x: ev.clientX, y: ev.clientY, ox: pan.x, oy: pan.y }; (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); }}
        onPointerMove={(ev) => { const d = drag.current; if (d) setPan({ x: d.ox + ev.clientX - d.x, y: d.oy + ev.clientY - d.y }); }} onPointerUp={() => { drag.current = null; }}
        onDoubleClick={() => { if (!editing) { setSmooth(true); setZ(z === 1 ? 2 : 1); setPan({ x: 0, y: 0 }); } }}>
        {bad && <div className="grid size-full place-items-center text-white/80"><div className="text-center"><BrokenImage className="mx-auto mb-3 size-14 opacity-70" />{t('preview.none')}</div></div>}
        {!editing && !bad && (() => {
          // the picture is laid out at its final fitted size before it is shown, so it never appears huge and then shrinks
          const k = nat && vbox.w && vbox.h ? Math.min(vbox.w / nat.w, vbox.h / nat.h, 1) : 0; const fw = nat ? Math.max(1, Math.round(nat.w * k)) : 0, fh = nat ? Math.max(1, Math.round(nat.h * k)) : 0;
          return <img src={src} alt="" draggable={false} decoding="async" onLoad={(ev) => setNat({ w: ev.currentTarget.naturalWidth || 1, h: ev.currentTarget.naturalHeight || 1 })} onError={() => setBad(true)}
            className="absolute top-1/2 left-1/2 max-w-none select-none" style={{ width: fw || undefined, height: fh || undefined, opacity: k ? 1 : 0, transform: `translate(-50%,-50%) translate(${pan.x}px,${pan.y}px) scale(${z})`, transition: smooth ? 'transform var(--dur-spatial) var(--spring-spatial)' : 'none', willChange: 'transform' }} />;
        })()}
        {editing && (
          <div ref={stage} className="absolute inset-6 grid place-items-center">
            {!img ? <div className="skeleton size-1/2" /> : (() => {
              const nw = ed.rot % 2 ? img.naturalHeight : img.naturalWidth, nh = ed.rot % 2 ? img.naturalWidth : img.naturalHeight;
              const k = Math.min(box.w / nw, box.h / nh); const w = Math.max(1, Math.floor(nw * k)), h = Math.max(1, Math.floor(nh * k));
              return (
                <div className="relative" style={{ width: w, height: h }}>
                  <canvas ref={cv} className="block size-full rounded-lg shadow-[var(--shadow-3)]" />
                  {tab === 'crop' && <CropOverlay crop={ed.crop} onChange={(c) => patch({ crop: c })} ratio={ratio} aspect={aspectNow} />}
                </div>
              );
            })()}
          </div>
        )}
        {!editing && !bad && (
          <div className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1.5 ${GLASS}`} onPointerDown={(ev) => ev.stopPropagation()} onDoubleClick={(ev) => ev.stopPropagation()}>
            <IconButton icon={ZoomOut} label="−" side="top" onClick={() => zoom(1 / 1.25, true)} /><span className="w-14 text-center text-sm font-medium tabular-nums">{Math.round(z * 100)}%</span>
            <IconButton icon={ZoomIn} label="+" side="top" onClick={() => zoom(1.25, true)} /><IconButton icon={FitScreen} label={t('viewer.fit')} side="top" onClick={() => { setSmooth(true); setZ(1); setPan({ x: 0, y: 0 }); }} />
            <i className="mx-1 h-6 w-px bg-outline-variant" />
            <button type="button" onClick={() => setEditing(true)} className="ripple inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 font-medium text-on-primary active:rounded-xl"><Pencil className="size-5" />{t('viewer.edit')}</button>
          </div>
        )}
      </div>
      {editing && (
        <aside className={`m-3 ml-0 flex w-[22rem] flex-none flex-col overflow-hidden rounded-[28px] anim-slide ${GLASS}`} onPointerDown={(ev) => ev.stopPropagation()}>
          <div className="flex gap-1 p-3 pb-1">
            {([['adjust', Tune, 'viewer.adjust'], ['transform', RotateRight, 'viewer.transform'], ['crop', Crop, 'viewer.crop']] as const).map(([id, I, k]) => (
              <button key={id} type="button" onClick={() => setTab(id)} className={`ripple flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium ${tab === id ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant hover:bg-on-surface/8'}`}><I solid={tab === id} className="size-5" />{t(k)}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-3">
            {tab === 'adjust' && <div className="space-y-1">
              <div className="mb-2 flex flex-wrap gap-1.5">{FILTERS.map((f) => <button key={f.id} type="button" onClick={() => patch(f.p)} className="chip ripple">{lang === 'vi' ? f.vi : f.en}</button>)}</div>
              {([['bright', 'viewer.brightness', 0, 200], ['contrast', 'viewer.contrast', 0, 200], ['sat', 'viewer.saturation', 0, 200], ['gray', 'viewer.mono', 0, 100], ['sepia', 'viewer.sepia', 0, 100]] as const).map(([k, l, mn, mx]) => (
                <div key={k}><div className="text-xs text-on-surface-variant">{t(l)}</div><Slider label={t(l)} value={ed[k]} min={mn} max={mx} width={268} format={(v) => v + '%'} onChange={(v) => patch({ [k]: v })} /></div>
              ))}
            </div>}
            {tab === 'transform' && <div className="grid grid-cols-2 gap-2">
              {([[RotateLeft, 'viewer.rotL', () => rotate(-1)], [RotateRight, 'viewer.rotR', () => rotate(1)], [Flip, 'viewer.flipH', () => patch({ fx: !ed.fx, crop: null })], [Flip, 'viewer.flipV', () => patch({ fy: !ed.fy, crop: null })]] as const).map(([I, k, run], i) => (
                <button key={i} type="button" onClick={run} className="ripple flex h-20 flex-col items-center justify-center gap-1 rounded-2xl bg-surface-container-highest text-sm font-medium"><I className={`size-6 ${i === 3 ? 'rotate-90' : ''}`} />{t(k)}</button>
              ))}
            </div>}
            {tab === 'crop' && <div>
              <p className="mb-3 text-sm text-on-surface-variant">{t('viewer.cropHint')}</p>
              <div className="flex flex-wrap gap-1.5">{ASPECTS.map((a) => <button key={a.id} type="button" onClick={() => pickAspect(a.id)} className={`chip ripple ${aspect === a.id ? 'on' : ''}`}>{a.id === 'free' ? t('viewer.free') : a.label}</button>)}</div>
              <button type="button" disabled={!ed.crop} onClick={() => patch({ crop: null })} className="btn btn-text mt-3 !px-0"><FilterNone />{t('viewer.clearCrop')}</button>
            </div>}
          </div>
          <div className="flex flex-wrap items-center gap-2 p-4 pt-2">
            <button type="button" aria-label={t('viewer.reset')} title={t('viewer.reset')} disabled={isNeutral(ed)} onClick={() => { setEd(NEUTRAL); setAspect('free'); }} className="ibtn ripple"><RotateCcw /></button>
            <span className="flex-1" />
            <button type="button" disabled={busy} onClick={() => setEditing(false)} className="btn btn-text !px-3">{t('common.cancel')}</button>
            <button type="button" disabled={busy || !img || isNeutral(ed)} onClick={() => void save(true)} className="btn btn-sm">{t('viewer.saveCopy')}</button>
            <button type="button" disabled={busy || !img || isNeutral(ed)} onClick={() => void save(false)} className="btn btn-sm btn-filled"><Save />{t('viewer.save')}</button>
          </div>
        </aside>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ video */
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const clock = (s: number) => { if (!isFinite(s)) return '0:00'; const m = Math.floor(s / 60), sec = Math.floor(s % 60); const h = Math.floor(m / 60); return h ? `${h}:${String(m % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`; };

/** Video player with Material 3 Expressive controls: big play button that changes shape, wavy-free scrubber, volume, speed, loop and fullscreen. */
function VideoStage({ e, src, onExternal }: { e: Entry; src: string; onExternal: () => void }) {
  const t = useT(); const box = useRef<HTMLDivElement>(null); const vid = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false); const [time, setTime] = useState(0); const [dur, setDur] = useState(0); const [buf, setBuf] = useState(0);
  const [vol, setVol] = useState(() => Number(localStorage.getItem('ef.vol') ?? 1)); const [muted, setMuted] = useState(false); const [rate, setRate] = useState(1); const [loop, setLoop] = useState(false);
  const [fs, setFs] = useState(false); const [show, setShow] = useState(true); const [err, setErr] = useState(false); const idle = useRef(0);
  useEffect(() => { setPlaying(false); setTime(0); setDur(0); setErr(false); setBuf(0); }, [src]);
  const wake = useCallback(() => { setShow(true); window.clearTimeout(idle.current); idle.current = window.setTimeout(() => { if (vid.current && !vid.current.paused) setShow(false); }, 2600); }, []);
  useEffect(() => () => window.clearTimeout(idle.current), []);
  const toggle = useCallback(() => { const v = vid.current; if (!v) return; if (v.paused) void v.play().catch(() => {}); else v.pause(); wake(); }, [wake]);
  const seek = useCallback((d: number) => { const v = vid.current; if (!v) return; v.currentTime = Math.min(v.duration || 0, Math.max(0, v.currentTime + d)); wake(); }, [wake]);
  const toggleFs = useCallback(() => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen().catch(() => {}); }, []);
  useEffect(() => { const f = () => setFs(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  useEffect(() => { const v = vid.current; if (v) { v.volume = vol; v.muted = muted; v.playbackRate = rate; v.loop = loop; } }, [vol, muted, rate, loop, src]);
  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'k') { ev.preventDefault(); ev.stopPropagation(); toggle(); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); ev.stopPropagation(); seek(5); } else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); seek(-5); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); setVol((v) => Math.min(1, +(v + 0.05).toFixed(2))); setMuted(false); } else if (ev.key === 'ArrowDown') { ev.preventDefault(); ev.stopPropagation(); setVol((v) => Math.max(0, +(v - 0.05).toFixed(2))); }
      else if (ev.key === 'm') setMuted((m) => !m); else if (ev.key === 'f') toggleFs(); else if (ev.key === 'l') setLoop((l) => !l);
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  }, [toggle, seek, toggleFs]);
  const pct = dur ? (time / dur) * 100 : 0; const VolIcon = muted || vol === 0 ? VolumeOff : vol < 0.5 ? VolumeDown : VolumeUp;
  return (
    <div ref={box} className={`relative flex min-h-0 flex-1 items-center justify-center bg-black ${show ? '' : 'cursor-none'}`} onPointerMove={wake} onDoubleClick={toggleFs}>
      <video ref={vid} src={src} autoPlay playsInline className="max-h-full max-w-full" onClick={toggle}
        onPlay={() => { setPlaying(true); wake(); }} onPause={() => { setPlaying(false); setShow(true); }} onTimeUpdate={(ev) => { setTime(ev.currentTarget.currentTime); const b = ev.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }}
        onLoadedMetadata={(ev) => setDur(ev.currentTarget.duration)} onError={() => setErr(true)} />
      {err && <div className="absolute inset-0 grid place-items-center text-white"><div className="text-center"><BrokenImage className="mx-auto mb-3 size-14 opacity-70" /><p className="mb-4">{t('viewer.cantPlay')}</p><button type="button" onClick={onExternal} className="btn btn-filled"><ExternalLink />{t('cmd.open')}</button></div></div>}
      {!err && !playing && dur > 0 && <button type="button" aria-label="Play" onClick={toggle} className="ripple absolute grid size-24 place-items-center rounded-[2rem] bg-primary-container text-on-primary-container shadow-[var(--shadow-3)] transition-[border-radius,transform] duration-300 hover:rounded-full active:scale-95 anim-pop"><Play solid className="size-12" /></button>}
      <div className={`absolute inset-x-6 bottom-6 flex flex-col gap-1 rounded-[28px] px-5 pt-3 pb-2 transition-[opacity,transform] duration-300 ${GLASS} ${show || !playing ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`} onPointerDown={(ev) => ev.stopPropagation()} onDoubleClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="w-14 text-right text-sm tabular-nums">{clock(time)}</span>
          <div className="relative min-w-0 flex-1">
            <input type="range" aria-label="Seek" className="f-range thin w-full" min={0} max={dur || 1} step={0.05} value={Math.min(time, dur || 0)} style={{ ['--p' as string]: pct + '%', ['--b' as string]: (dur ? (buf / dur) * 100 : 0) + '%' }}
              onChange={(ev) => { const v = vid.current; if (v) v.currentTime = Number(ev.target.value); setTime(Number(ev.target.value)); }} />
          </div>
          <span className="w-14 text-sm tabular-nums">{clock(dur)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="ripple ibtn filled !size-12 !text-on-primary">{playing ? <Pause solid className="size-7" /> : <Play solid className="size-7" />}</button>
          <IconButton icon={Replay10} label="−10 s" side="top" onClick={() => seek(-10)} /><IconButton icon={Forward10} label="+10 s" side="top" onClick={() => seek(10)} />
          <span className="flex-1" />
          <IconButton icon={VolIcon} label={t('viewer.mute')} kbd="M" side="top" onClick={() => setMuted((m) => !m)} />
          <input type="range" aria-label="Volume" className="f-range thin !w-24" min={0} max={1} step={0.01} value={muted ? 0 : vol} style={{ width: 96, ['--p' as string]: (muted ? 0 : vol) * 100 + '%' }} onChange={(ev) => { const v = Number(ev.target.value); setVol(v); setMuted(false); localStorage.setItem('ef.vol', String(v)); }} />
          <button type="button" title={t('viewer.speed')} onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])} className="ripple inline-flex h-10 min-w-14 items-center justify-center gap-1 rounded-full px-3 text-sm font-medium"><Speed className="size-5" />{rate}×</button>
          <IconButton icon={Loop} label={t('viewer.loop')} kbd="L" side="top" onClick={() => setLoop((l) => !l)} className={loop ? 'on' : ''} />
          <IconButton icon={fs ? FullscreenExit : Fullscreen} label={t('viewer.fullscreen')} kbd="F" side="top" onClick={toggleFs} />
        </div>
      </div>
      <span className="sr-only">{e.name}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ viewer */
/** Built-in media viewer (Enter / double-click on an image or video): zoom, pan and basic editing for pictures, a full player for video.
 *  PageUp / PageDown or the arrows move through the other pictures and videos of the folder. */
export function MediaViewer() {
  const t = useT(); const e = useUI((s) => s.modals.media) as Entry | undefined; const id = useExplorer((s) => s.activePane);
  const list = useMemo(() => (e ? getView(id).list.filter((x) => viewerKind(x)) : []), [e, id]);
  const idx = e ? list.findIndex((x) => x.path === e.path) : -1;
  const [ver, setVer] = useState(0);
  useEffect(() => setVer(0), [e?.path]);
  const go = useCallback((d: number) => { if (list.length > 1 && idx >= 0) openModal('media', list[(idx + d + list.length) % list.length]); }, [list, idx]);
  const kind = e ? viewerKind(e) : null;
  useEffect(() => {
    if (!e) return;
    const h = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (document.fullscreenElement) void document.exitFullscreen(); else closeModal('media'); }
      else if (ev.key === 'PageDown' || (kind === 'img' && ev.key === 'ArrowRight' && !(ev.target as HTMLElement).closest('input'))) { ev.preventDefault(); go(1); }
      else if (ev.key === 'PageUp' || (kind === 'img' && ev.key === 'ArrowLeft' && !(ev.target as HTMLElement).closest('input'))) { ev.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  }, [e, go, kind]);
  if (!e || !kind) return null;
  const src = convertFileSrc(e.path) + (ver ? `?v=${ver}` : '');
  return createPortal(
    <div className="fixed inset-0 z-[120] flex flex-col bg-[color-mix(in_oklab,black_90%,var(--primary))] animate-[scrim-in_var(--dur-effects)_linear]" role="dialog" aria-modal="true" aria-label={e.name}>
      <header className="flex flex-none items-center gap-1 px-4 py-3 text-white">
        <IconButton icon={ArrowLeft} label={t('common.close')} kbd="Esc" onClick={() => closeModal('media')} className="!text-white" />
        <span className="ml-2 min-w-0 flex-1 truncate text-lg font-medium">{e.name}</span>
        {list.length > 1 && <span className="mr-2 text-sm opacity-70">{idx + 1} / {list.length}</span>}
        {list.length > 1 && <><IconButton icon={ChevronLeft} label="Previous" kbd="PgUp" onClick={() => go(-1)} className="!text-white" /><IconButton icon={ChevronRight} label="Next" kbd="PgDn" onClick={() => go(1)} className="!text-white" /></>}
        <IconButton icon={ExternalLink} label={t('cmd.open')} onClick={() => { void api.openItem(e.path).catch((err) => toast(errText(err), 'error')); }} className="!text-white" />
        <IconButton icon={X} label={t('common.close')} onClick={() => closeModal('media')} className="!text-white" />
      </header>
      <div key={e.path} className="flex min-h-0 flex-1">
        {kind === 'img' ? <ImageStage e={e} src={src} onSaved={() => setVer((v) => v + 1)} /> : <VideoStage e={e} src={src} onExternal={() => { void api.openItem(e.path).catch((err) => toast(errText(err), 'error')); }} />}
      </div>
    </div>, document.body);
}
