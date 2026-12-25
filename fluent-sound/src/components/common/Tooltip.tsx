import { onSettled } from "solid-js";

/**
 * One global Fluent tooltip. Any element with `data-tip` gets it. It is positioned in viewport
 * space (flips above when there is no room below, clamps to the window edges), so it is never
 * clipped by `overflow: hidden` containers or by the window border.
 */
export function TooltipHost() {
  let el: HTMLDivElement | undefined;

  onSettled(() => {
    let current: Element | null = null;
    let timer = 0;
    let watch = 0;
    let lastHide = 0;
    const M = 8;

    const place = (target: Element) => {
      if (!el) return;
      el.textContent = (target as HTMLElement).dataset.tip ?? "";
      el.style.visibility = "hidden";
      el.dataset.show = "true";
      const r = target.getBoundingClientRect();
      const t = el.getBoundingClientRect();
      const x = Math.min(Math.max(M, r.left + r.width / 2 - t.width / 2), window.innerWidth - t.width - M);
      let y = r.bottom + 6;
      if (y + t.height > window.innerHeight - M) y = r.top - t.height - 6;
      y = Math.max(M, y);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      el.style.visibility = "visible";
      watch = window.setInterval(() => { if (!current?.isConnected) hide(); }, 200);
    };
    const hide = () => {
      window.clearTimeout(timer);
      window.clearInterval(watch);
      if (current && el?.dataset.show === "true") lastHide = performance.now();
      current = null;
      if (el) el.dataset.show = "false";
    };
    const enter = (e: Event) => {
      const t = (e.target as Element | null)?.closest?.("[data-tip]");
      if (!t || t === current) return;
      hide();
      current = t;
      timer = window.setTimeout(() => place(t), performance.now() - lastHide < 500 ? 0 : 450);
    };
    const leave = (e: Event) => {
      const rel = (e as PointerEvent).relatedTarget as Node | null;
      if (current && !(rel && current.contains(rel))) hide();
    };
    const opts = { capture: true } as const;
    document.addEventListener("pointerover", enter, opts);
    document.addEventListener("pointerout", leave, opts);
    document.addEventListener("focusin", enter, opts);
    document.addEventListener("focusout", hide, opts);
    document.addEventListener("pointerdown", hide, opts);
    document.addEventListener("scroll", hide, opts);
    document.addEventListener("wheel", hide, { capture: true, passive: true });
    window.addEventListener("blur", hide);
    window.addEventListener("keydown", (e) => e.key === "Escape" && hide());
    return () => {
      hide();
      document.removeEventListener("pointerover", enter, opts);
      document.removeEventListener("pointerout", leave, opts);
      document.removeEventListener("focusin", enter, opts);
      document.removeEventListener("focusout", hide, opts);
      document.removeEventListener("pointerdown", hide, opts);
      document.removeEventListener("scroll", hide, opts);
    };
  });

  return <div ref={(n) => (el = n)} class="tooltip" role="tooltip" data-show="false" />;
}
