import { cloneElement, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';

type Side = 'bottom' | 'top' | 'right';
interface Anchor { l: number; t: number; r: number; b: number }
const GAP = 8; const EDGE = 6;

/** The bubble measures itself, picks the side that fits and is clamped inside the window, so it is never cut off at a corner or an edge. */
function Bubble({ a, side, label, kbd }: { a: Anchor; side: Side; label: string; kbd?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const n = el.current; if (!n) return;
    const w = n.offsetWidth, h = n.offsetHeight, vw = innerWidth, vh = innerHeight;
    const cx = (a.l + a.r) / 2, cy = (a.t + a.b) / 2;
    let x: number, y: number;
    if (side === 'right') {
      x = a.r + GAP + 2; if (x + w > vw - EDGE) x = a.l - GAP - 2 - w; // no room on the right: open to the left
      y = cy - h / 2;
    } else {
      let below = side === 'bottom';
      if (below && a.b + GAP + h > vh - EDGE) below = false; // would run off the bottom: flip up
      if (!below && a.t - GAP - h < EDGE) below = true;      // would run off the top: flip down
      y = below ? a.b + GAP : a.t - GAP - h; x = cx - w / 2;
    }
    x = Math.max(EDGE, Math.min(x, vw - w - EDGE)); y = Math.max(EDGE, Math.min(y, vh - h - EDGE));
    setAt({ x: Math.round(x), y: Math.round(y) });
  }, [a, side, label, kbd]);
  return (
    <div ref={el} role="tooltip" className="pointer-events-none fixed top-0 left-0 z-[300] flex w-max max-w-[min(20rem,calc(100vw-12px))] animate-[fade-in_var(--dur-effects-fast)_linear] items-center gap-2 rounded-lg bg-inverse-surface px-3 py-1.5 text-xs font-medium text-inverse-on-surface shadow-[var(--shadow-2)]"
      style={{ transform: at ? `translate(${at.x}px, ${at.y}px)` : 'translate(0,0)', visibility: at ? 'visible' : 'hidden' }}>
      <span className="whitespace-pre-line">{label}</span>
      {kbd && <span className="flex-none rounded-md bg-inverse-on-surface/15 px-1.5 py-0.5 text-[0.6875rem] text-inverse-on-surface/80">{kbd}</span>}
    </div>
  );
}

/** Custom tooltip: appears after a short delay, flips and clamps to stay on screen, shows an optional shortcut. */
export function Tooltip({ label, kbd, children, side = 'bottom' }: { label?: string; kbd?: string; children: ReactElement<Record<string, unknown>>; side?: Side }) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!label) return children;
  const show = (el: HTMLElement) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (!el.isConnected) return; const r = el.getBoundingClientRect(); setAnchor({ l: r.left, t: r.top, r: r.right, b: r.bottom }); }, 400);
  };
  const hide = () => { window.clearTimeout(timer.current); setAnchor(null); };
  const child = cloneElement(children, {
    'aria-label': label,
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => { (children.props.onMouseEnter as ((e: unknown) => void) | undefined)?.(e); show(e.currentTarget); },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => { (children.props.onMouseLeave as ((e: unknown) => void) | undefined)?.(e); hide(); },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { (children.props.onPointerDown as ((e: unknown) => void) | undefined)?.(e); hide(); },
    onFocus: (e: React.FocusEvent<HTMLElement>) => { (children.props.onFocus as ((e: unknown) => void) | undefined)?.(e); if (e.currentTarget.matches(':focus-visible')) show(e.currentTarget); },
    onBlur: (e: React.FocusEvent<HTMLElement>) => { (children.props.onBlur as ((e: unknown) => void) | undefined)?.(e); hide(); }
  });
  return <>{child}{anchor && createPortal(<Bubble a={anchor} side={side} label={label} kbd={kbd} />, document.body)}</>;
}
