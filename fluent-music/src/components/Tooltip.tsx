import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Fluent tooltip for every element that has a `title` attribute (one listener, no per-component code).
 * The native tooltip is replaced because it ignores the app theme and is slow; this one fades in after a short delay, appears
 * at once while moving between neighbouring controls, and is kept fully inside the window (flips above / clamps to the sides).
 */
const SHOW_DELAY = 450;
const GAP = 8;
const MARGIN = 8;

interface Tip { text: string; rect: DOMRect }

export function GlobalTooltip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let lastHidden = 0;
    let cur: HTMLElement | null = null;
    let stashed = '';

    // the native tooltip is suppressed by moving the text out of `title` while the pointer is over the element
    const restore = () => {
      if (cur && stashed && !cur.hasAttribute('title')) cur.setAttribute('title', stashed);
      cur = null; stashed = '';
    };
    const hide = () => {
      window.clearTimeout(timer);
      setTip((t) => { if (t) lastHidden = performance.now(); return null; });
      restore();
    };
    const show = (el: HTMLElement, text: string, instant: boolean) => {
      window.clearTimeout(timer);
      const go = () => { if (el.isConnected) setTip({ text, rect: el.getBoundingClientRect() }); };
      if (instant) go(); else timer = window.setTimeout(go, SHOW_DELAY);
    };
    const target = (e: Event) => (e.target instanceof Element ? (e.target.closest('[title]') as HTMLElement | null) : null);

    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      // still inside the element whose title was taken (its `title` is gone, so closest() would miss it)
      if (cur && e.target instanceof Node && cur.contains(e.target)) return;
      const el = target(e);
      if (el === cur) return;
      hide();
      if (!el) return;
      const text = el.getAttribute('title')?.trim();
      if (!text) return;
      cur = el; stashed = text;
      el.removeAttribute('title');
      show(el, text, performance.now() - lastHidden < 300);
    };
    const focus = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement) || !e.target.matches(':focus-visible')) return;
      const el = e.target.closest('[title]') as HTMLElement | null;
      const text = el?.getAttribute('title')?.trim();
      if (!el || !text) return;
      hide();
      cur = el; stashed = text;
      el.removeAttribute('title');
      show(el, text, true);
    };
    const leave = (e: PointerEvent) => { if (!e.relatedTarget) hide(); };
    const opts = { capture: true, passive: true } as const;
    document.addEventListener('pointerover', over, opts);
    document.addEventListener('pointerdown', hide, opts);
    document.addEventListener('focusin', focus, opts);
    document.addEventListener('focusout', hide, opts);
    document.addEventListener('keydown', hide, opts);
    document.addEventListener('wheel', hide, opts);
    document.addEventListener('scroll', hide, opts);
    document.addEventListener('pointerout', leave, opts);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      document.removeEventListener('pointerover', over, opts);
      document.removeEventListener('pointerdown', hide, opts);
      document.removeEventListener('focusin', focus, opts);
      document.removeEventListener('focusout', hide, opts);
      document.removeEventListener('keydown', hide, opts);
      document.removeEventListener('wheel', hide, opts);
      document.removeEventListener('scroll', hide, opts);
      document.removeEventListener('pointerout', leave, opts);
      window.removeEventListener('blur', hide);
    };
  }, []);

  // measure, then place: below the element, above when there is no room, always inside the window
  useLayoutEffect(() => {
    if (!tip || !box.current) { setPos(null); return; }
    const { width: w, height: h } = box.current.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight, r = tip.rect;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(MARGIN, Math.min(left, vw - w - MARGIN));
    let top = r.bottom + GAP;
    if (top + h > vh - MARGIN) top = r.top - h - GAP;
    if (top < MARGIN) top = Math.max(MARGIN, Math.min(vh - h - MARGIN, r.bottom + GAP));
    setPos({ left: Math.round(left), top: Math.round(top) });
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={box} role="tooltip" aria-hidden
      className="fl-tooltip fixed z-[200] pointer-events-none max-w-[320px] px-2.5 py-1.5 rounded-md text-body-sm"
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
    >
      {tip.text}
    </div>
  );
}
