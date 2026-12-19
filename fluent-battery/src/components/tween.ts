import { createEffect, createSignal } from "solid-js";

/** Smoothly animates a number towards its latest value (count-up effect). */
export function tween(src: () => number | null | undefined, ms = 800) {
  const [v, setV] = createSignal(0);
  let cur = 0;
  createEffect(() => src(), (to) => {
    if (to == null) return;
    const from = cur, t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      cur = from + (to - from) * (1 - Math.pow(1 - p, 3));
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  });
  return v;
}
