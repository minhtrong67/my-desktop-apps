import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { tr } from '../lib/i18n';
import { Cover } from './Cover';
import { Button, Icon, IconButton, Segmented } from './ui';
import { LoadingIndicator } from './Expressive';
import { SeekBar, TransportControls } from './PlayerControls';
import { QueuePanel } from './QueuePanel';
import { WindowControls } from './TitleBar';
import { useCurrent, useStore } from '../lib/store';
import { useCover } from '../lib/cover';
import { engine } from '../lib/audio';
import { fetchLyricsOnline, readLyrics, writeTextFile, type OnlineLyrics } from '../lib/tauri';
import { activeLine, parseLyrics, type Lyrics } from '../lib/lrc';
import { SHAPE_COOKIE, SHAPE_SQUIRCLE } from '../lib/shapes';
import { playClose, playOpen, prefersReducedMotion, type MorphTargets } from '../lib/morph';

/** Average level (0..1) of a slice of the spectrum */
const energy = (spec: Uint8Array, from: number, to: number) => {
  const a = Math.floor(from * spec.length), b = Math.max(a + 1, Math.floor(to * spec.length));
  let sum = 0;
  for (let i = a; i < b; i++) sum += spec[i];
  return sum / (b - a) / 255;
};

/**
 * The only effect: Material 3 Expressive "wavy" ribbons. Three thick, round-capped waves (like the wavy progress
 * indicator) travel at different speeds; the bass, mids and highs set how tall each one swells.
 */
export function WaveVisualizer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    let t = 0;
    const amp = [0.1, 0.1, 0.1]; // smoothed amplitudes
    const layers = [
      { color: '--md-primary', band: [0, 0.06], len: 1.0, speed: 1.0, width: 9, alpha: 1 },
      { color: '--md-tertiary', band: [0.06, 0.22], len: 0.62, speed: -1.35, width: 7, alpha: 0.85 },
      { color: '--md-secondary', band: [0.22, 0.6], len: 0.4, speed: 1.9, width: 5, alpha: 0.7 },
    ];
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const playing = !engine.audio.paused;
      const spec = engine.getSpectrum();
      t += playing ? 0.035 : 0.006;
      const root = getComputedStyle(document.documentElement);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      layers.forEach((L, k) => {
        // target swell: real spectrum when available, a gentle pulse otherwise
        const target = !playing ? 0.07 : spec ? 0.1 + Math.min(1, energy(spec, L.band[0], L.band[1]) * 1.5) * 0.9 : 0.35 + 0.2 * Math.sin(t * 1.6 + k * 2);
        amp[k] += (target - amp[k]) * 0.14; // spring-like follow
        const rgb = root.getPropertyValue(L.color).trim().split(' ').join(',');
        const lambda = Math.max(90, w * 0.22 * L.len);
        const mid = h / 2 + (k - 1) * h * 0.06;
        const peak = (h / 2 - L.width - 6) * amp[k];
        ctx.strokeStyle = `rgba(${rgb}, ${L.alpha})`;
        ctx.lineWidth = L.width;
        ctx.beginPath();
        const step = 5;
        for (let x = -step; x <= w + step; x += step) {
          // the wave fades toward both edges so the ribbon floats instead of being cut off
          const edge = Math.sin(Math.PI * Math.min(1, Math.max(0, x / w))) ** 0.6;
          const y = mid + Math.sin((x / lambda) * Math.PI * 2 + t * L.speed * 2) * peak * edge;
          if (x === -step) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="w-full h-full" aria-hidden />;
}

/** − / + 0.1 s correction for the timing of the lyrics (saved per song) */
function OffsetControl({ id }: { id: string }) {
  const ms = useStore((s) => s.lyricOffsets[id] ?? 0);
  const setOffset = useStore((s) => s.setLyricOffset);
  const label = `${ms > 0 ? '+' : ''}${(ms / 1000).toFixed(1)}s`;
  return (
    <div className="inline-flex items-center gap-0.5 h-10 pl-3 pr-1 rounded-full bg-surface-container-high text-label-lg animate-fade-in">
      <Icon name="timer" size={18} className="text-on-surface-variant mr-1" />
      <IconButton icon="remove" size="sm" title={tr('lyricsEarlier')} onClick={() => setOffset(id, ms - 100)} />
      <span className="tabular-nums w-12 text-center" aria-live="polite">{label}</span>
      <IconButton icon="add" size="sm" title={tr('lyricsLater')} onClick={() => setOffset(id, ms + 100)} />
      <IconButton icon="restart" size="sm" title={tr('lyricsOffsetReset')} disabled={ms === 0} onClick={() => setOffset(id, 0)} />
    </div>
  );
}

/** Lyrics found on LRCLIB during this session (null = looked up, nothing found); `autoTried` stops automatic lookups from repeating */
const lyricsCache = new Map<string, OnlineLyrics | null>();
const autoTried = new Set<string>();

function LyricsPane() {
  const t = useCurrent();
  const position = useStore((s) => s.position);
  const offsetMs = useStore((s) => (t ? s.lyricOffsets[t.id] ?? 0 : 0));
  const seek = useStore((s) => s.seek);
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState<{ raw: string; saved: boolean; source: string } | null>(null);
  const autoLyrics = useStore((s) => s.settings.autoLyrics);
  const [searching, setSearching] = useState(false);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const scroller = useRef<HTMLDivElement>(null);

  const show = (res: OnlineLyrics) => {
    const raw = res.synced.trim() ? res.synced : res.plain;
    const parsed = parseLyrics(raw);
    setLyrics(parsed);
    setOnline({ raw, saved: false, source: [res.artist, res.title].filter(Boolean).join(' – ') });
  };

  /** `silent` = started by the "find lyrics automatically" setting: no toast when nothing is found */
  const searchOnline = async (silent = false) => {
    if (!t || searching) return;
    const toast = useStore.getState().showToast;
    setSearching(true);
    try {
      const noArtist = t.artist === tr('unknownArtist');
      const res = await fetchLyricsOnline(t.title, noArtist ? '' : t.artist, t.album, t.duration);
      const raw = res ? (res.synced.trim() ? res.synced : res.plain) : '';
      if (res && raw.trim()) {
        lyricsCache.set(t.id, res);
        show(res);
      } else {
        lyricsCache.set(t.id, null);
        if (!silent) toast(tr('lyricsNotFoundOnline'), undefined, undefined, 'warning');
      }
    } catch (e) {
      // network / server problems are not "not found": offer to try again
      if (!silent) toast(tr('lyricsOnlineFailed', { e: String(e) }), tr('retry'), () => void searchOnline(false), 'error');
    } finally {
      setSearching(false);
    }
  };

  const saveLrc = async () => {
    if (!t || !online) return;
    const toast = useStore.getState().showToast;
    try {
      await writeTextFile(t.path.replace(/\.[^.\\/]+$/, '.lrc'), online.raw);
      setOnline({ ...online, saved: true });
      toast(tr('lyricsSaved'), undefined, undefined, 'success');
    } catch (e) {
      toast(tr('lyricsSaveFailed', { e: String(e) }), undefined, undefined, 'error');
    }
  };

  useEffect(() => {
    if (!t) return;
    let alive = true;
    setLoading(true);
    setLyrics(null);
    setOnline(null);
    readLyrics(t.path)
      .then((raw) => alive && setLyrics(raw ? parseLyrics(raw) : null))
      .catch(() => alive && setLyrics(null))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [t?.id]);

  // no saved lyrics: show what was already found for this song, or look it up when the setting is on
  useEffect(() => {
    if (!t || loading || (lyrics && lyrics.lines.length)) return;
    const hit = lyricsCache.get(t.id);
    if (hit) show(hit);
    else if (autoLyrics && hit === undefined && !autoTried.has(t.id)) {
      autoTried.add(t.id);
      void searchOnline(true);
    }
     
  }, [t?.id, loading, lyrics, autoLyrics]);

  const active = useMemo(() => (lyrics?.synced ? activeLine(lyrics.lines, position + offsetMs / 1000) : -1), [lyrics, position, offsetMs]);
  useEffect(() => {
    // scroll only the lyrics box: scrollIntoView would also scroll the (overflow: hidden) page around it and push the whole screen up
    const box = scroller.current;
    const el = refs.current[active];
    if (active < 0 || !box || !el) return;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    box.scrollTo({ top: box.scrollTop + (r.top - b.top) - b.height * 0.38 + r.height / 2, behavior: 'smooth' });
  }, [active]);

  if (loading) return <div className="h-full flex flex-col gap-3 items-center justify-center text-on-surface-variant"><LoadingIndicator size={40} />{tr('lyricsLoading')}</div>;
  if (!lyrics || !lyrics.lines.length)
    return (
      <div className="h-full flex flex-col items-center justify-center text-center text-on-surface-variant gap-2 px-10">
        <Icon name="lyrics" size={48} />
        <div className="text-title-md text-on-surface">{tr('noLyrics')}</div>
        <div className="text-body-md">{tr('noLyricsHelp')}</div>
        <Button variant="tonal" icon="cloud_download" className="mt-2" disabled={searching} onClick={() => void searchOnline(false)}>{searching ? tr('lyricsSearching') : tr('lyricsSearchOnline')}</Button>
        <div className="text-body-sm">{tr('lyricsOnlineNote')}</div>
      </div>
    );
  return (
    <div ref={scroller} className="h-full overflow-y-auto overflow-x-hidden overscroll-contain text-center [mask-image:linear-gradient(to_bottom,black_calc(100%-96px),transparent)]">
      {(online || (lyrics.synced && t)) && (
        <div className="sticky top-0 z-10 h-0">
          {lyrics.synced && t && <div className="absolute top-3 left-4"><OffsetControl id={t.id} /></div>}
          {online && (
            <div className="absolute top-3 right-4 flex items-center gap-2 animate-fade-in">
              <span title={online.source} className="px-3 h-8 max-w-[300px] inline-flex items-center rounded-full bg-surface-container-high text-label-md text-on-surface-variant"><span className="truncate">{tr('lyricsFromOnline')}{online.source ? ` · ${online.source}` : ''}</span></span>
              {!online.saved && <Button variant="tonal" icon="save" onClick={saveLrc}>{tr('lyricsSaveLrc')}</Button>}
            </div>
          )}
        </div>
      )}
      <div className="px-10 pt-16 pb-[60vh]">
      {lyrics.lines.map((l, i) => {
        // synced lyrics: the further a line is from the one being sung, the softer it gets (focus effect)
        const d = lyrics.synced && active >= 0 ? Math.abs(i - active) : 0;
        const style = lyrics.synced && active >= 0
          ? { opacity: d === 0 ? 1 : Math.max(0.16, 0.72 - d * 0.14), filter: d === 0 ? 'none' : `blur(${Math.min(2.5, d * 0.55).toFixed(2)}px)`, transform: d === 0 ? 'scale(1.1)' : 'scale(1)' }
          : undefined;
        return (
          <div
            key={i} ref={(el) => (refs.current[i] = el)} style={style}
            onClick={() => lyrics.synced && seek(l.time)}
            className={`py-2 origin-center transition-[opacity,filter,transform,color] duration-500 ease-emphasized ${lyrics.synced ? 'cursor-pointer text-title-lg hover:!opacity-100 hover:!blur-none' : 'text-body-lg text-on-surface'} ${i === active ? 'text-primary font-medium lyric-glow' : lyrics.synced ? 'text-on-surface-variant' : ''}`}
          >
            {l.text || '♪'}
          </div>
        );
      })}
      </div>
    </div>
  );
}

function VizTab() {
  return (
    <div className="h-full p-8 flex items-center">
      <div className="w-full h-[min(60%,320px)]"><WaveVisualizer /></div>
    </div>
  );
}

export function NowPlaying({ open = true, onClosed }: { open?: boolean; onClosed?: () => void }) {
  const t = useCurrent();
  const rootRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const opening = useRef<{ cancel: () => void } | null>(null);
  const closing = useRef(false);

  const targets = (): MorphTargets | null => {
    const root = rootRef.current;
    if (!root) return null;
    return { root, cover: coverRef.current, items: [...root.querySelectorAll<HTMLElement>('[data-np]')] };
  };

  // opens: the player bar grows into this view (before the first paint, so there is no flash)
  useLayoutEffect(() => {
    const tg = targets();
    if (!tg || prefersReducedMotion()) return;
    opening.current = playOpen(tg);
    return () => opening.current?.cancel();
     
  }, []);

  // closes: the same movement backwards, then the parent unmounts the view
  useEffect(() => {
    if (open || closing.current) return;
    closing.current = true;
    const tg = targets();
    opening.current?.cancel();
    if (!tg || prefersReducedMotion()) { onClosed?.(); return; }
    void playClose(tg).then(() => onClosed?.());
     
  }, [open]);
  const cover = useCover(t);
  const liked = useStore((s) => (t ? !!s.liked[t.id] : false));
  const [tab, setTab] = useState<'lyrics' | 'viz' | 'queue'>('lyrics');
  const playing = useStore((s) => s.isPlaying);
  const st = useStore.getState();
  if (!t) return null;
  return (
    <div ref={rootRef} className="fixed inset-0 z-40 bg-surface overflow-clip flex flex-col" style={{ pointerEvents: open ? undefined : 'none' }}>
      {cover && <img src={cover} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125 pointer-events-none" />}
      <div className="np-shape w-[58vw] h-[58vw] bg-primary -top-[22vw] -left-[16vw]" style={{ clipPath: SHAPE_COOKIE }} />
      <div className="np-shape w-[44vw] h-[44vw] bg-tertiary -bottom-[16vw] -right-[10vw]" style={{ clipPath: SHAPE_SQUIRCLE, animationDelay: '-9s', animationDirection: 'alternate-reverse' }} />
      <div className="absolute inset-0 bg-gradient-to-b from-primary-container/30 to-surface/80 pointer-events-none" />
      <div data-np data-tauri-drag-region className="relative h-14 shrink-0 flex items-center justify-between px-3">
        <IconButton icon="expand_more" title={`${tr('collapse')} (Esc)`} onClick={() => st.set({ showNowPlaying: false })} />
        <div className="text-title-sm text-on-surface-variant pointer-events-none">{tr('nowPlaying')}</div>
        <WindowControls />
      </div>
      <div className="relative flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(340px,5fr)_6fr] gap-8 px-10 pb-8">
        <div className="flex flex-col items-center justify-center min-h-0 gap-5">
          <div ref={coverRef} className="w-[min(46vh,100%)] aspect-square max-w-[440px]" style={{ filter: 'drop-shadow(0 22px 30px rgb(var(--md-primary) / 0.28))' }}><Cover key={t.id} track={t} eager className={`cover-in morph-shape w-full h-full ${playing ? 'breathe' : 'scale-[0.96]'}`} style={{ clipPath: playing ? SHAPE_COOKIE : SHAPE_SQUIRCLE }} iconSize={96} /></div>
          <div data-np className="w-full max-w-[440px]">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-headline-sm">{t.title}</div>
                <div className="truncate text-body-lg text-on-surface-variant">{t.artist} • {t.album}</div>
              </div>
              <IconButton icon="favorite" active={liked} fill={liked} pop title={`${tr('favorite')} (L)`} onClick={() => st.toggleLike(t.id)} />
            </div>
            <SeekBar className="mt-2" />
            <div className="flex justify-center mt-2"><TransportControls size="lg" /></div>
          </div>
        </div>
        <div data-np className="min-h-0 flex flex-col rounded-[32px] bg-surface-container/70 backdrop-blur overflow-hidden">
          <div className="p-4 flex justify-center shrink-0">
            <Segmented value={tab} onChange={setTab} options={[{ value: 'lyrics', label: tr('tabLyrics'), icon: 'lyrics' }, { value: 'viz', label: tr('tabEffects'), icon: 'equalizer' }, { value: 'queue', label: tr('tabQueue'), icon: 'queue_music' }]} />
          </div>
          <div className="flex-1 min-h-0">
            {tab === 'lyrics' && <LyricsPane />}
            {tab === 'viz' && <VizTab />}
            {tab === 'queue' && <QueuePanel embedded />}
          </div>
        </div>
      </div>
    </div>
  );
}
