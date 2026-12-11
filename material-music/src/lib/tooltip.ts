/**
 * Material 3 plain tooltips for every element with a `title`.
 * Replaces the native tooltip so it is styled, never covered by the window edge (it flips above / below and is
 * clamped inside the window) and disappears when you click, scroll or press a key.
 */
let tip: HTMLDivElement | null = null;
let timer = 0;
let current: HTMLElement | null = null;

const hide = () => {
  window.clearTimeout(timer);
  current = null;
  if (tip) tip.dataset.show = '0';
};

function show(el: HTMLElement) {
  const text = el.dataset.tip;
  if (!text || !el.isConnected) return;
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'm3-tooltip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
  }
  tip.textContent = text;
  tip.dataset.show = '0';
  const r = el.getBoundingClientRect();
  const gap = 8, pad = 8;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let top = r.bottom + gap;
  let side = 'below';
  if (top + h > innerHeight - pad) { top = r.top - gap - h; side = 'above'; }
  if (top < pad) top = Math.max(pad, Math.min(innerHeight - h - pad, r.bottom + gap));
  const left = Math.max(pad, Math.min(innerWidth - w - pad, r.left + r.width / 2 - w / 2));
  tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  tip.dataset.side = side;
  requestAnimationFrame(() => { if (tip && current === el) tip.dataset.show = '1'; });
}

export function installTooltips() {
  document.addEventListener('mouseover', (e) => {
    const el = (e.target as Element | null)?.closest?.('[title],[data-tip]') as HTMLElement | null;
    if (el === current) return;
    hide();
    if (!el) return;
    const t = el.getAttribute('title');
    if (t) { // take over from the native tooltip, keep the accessible name
      el.dataset.tip = t;
      if (!el.hasAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', t);
      el.removeAttribute('title');
    }
    if (!el.dataset.tip) return;
    current = el;
    timer = window.setTimeout(() => show(el), tip?.dataset.show === '1' ? 0 : 450);
  }, { passive: true });
  document.addEventListener('mouseout', (e) => { if (!(e.relatedTarget as Element | null)?.closest?.('[data-tip]')) hide(); }, { passive: true });
  for (const ev of ['mousedown', 'keydown', 'wheel', 'blur', 'dragstart']) window.addEventListener(ev, hide, { passive: true, capture: true });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
}
