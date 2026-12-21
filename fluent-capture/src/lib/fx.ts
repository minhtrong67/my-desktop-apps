/**
 * Tooltips and the Fluent "reveal" highlight, installed once per window with event delegation
 * (no per-element listeners, no idle cost).
 *
 * Tooltips replace the native `title` bubble, which cannot be styled and is clipped near screen
 * edges: ours is clamped to the viewport and flips above the element when there is no room below.
 */
export function installFx() {
  const tip = document.createElement("div");
  tip.className = "tooltip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);

  let timer = 0;
  let cur: HTMLElement | null = null;

  const hide = () => {
    clearTimeout(timer);
    tip.classList.remove("show");
    cur = null;
  };

  const show = (el: HTMLElement) => {
    const text = el.dataset.tip;
    if (!text || !el.isConnected) return;
    tip.textContent = text;
    tip.style.transform = "translate(0,-9999px)";
    tip.classList.remove("show");
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight, gap = 8, edge = 8;
    let x = r.left + r.width / 2 - w / 2;
    x = Math.max(edge, Math.min(innerWidth - w - edge, x));
    let y = r.bottom + gap;
    let side = "b";
    if (y + h > innerHeight - edge) { y = r.top - h - gap; side = "t"; }
    if (y < edge) y = Math.max(edge, Math.min(innerHeight - h - edge, r.bottom + gap));
    tip.dataset.side = side;
    tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    requestAnimationFrame(() => tip.classList.add("show"));
  };

  document.addEventListener("pointerover", (e) => {
    const el = (e.target as HTMLElement).closest?.("[title],[data-tip]") as HTMLElement | null;
    if (!el) return;
    const title = el.getAttribute("title");
    if (title) {
      el.dataset.tip = title;
      if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", title);
      el.removeAttribute("title"); // suppress the native bubble
    }
    if (el === cur) return;
    hide();
    cur = el;
    timer = window.setTimeout(() => show(el), 420);
  }, true);
  document.addEventListener("pointerout", (e) => {
    if (cur && !cur.contains(e.relatedTarget as Node | null)) hide();
  }, true);
  for (const ev of ["pointerdown", "keydown", "wheel", "blur"] as const) window.addEventListener(ev, hide, true);
  document.addEventListener("scroll", hide, true);

  // Reveal highlight: a soft light that follows the pointer inside `.reveal` surfaces.
  let raf = 0;
  document.addEventListener("pointermove", (e) => {
    if (raf) return;
    const t = e.target as HTMLElement;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = t.closest?.(".reveal") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }, { passive: true });
}
