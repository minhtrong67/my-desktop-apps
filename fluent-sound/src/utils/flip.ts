/** FLIP reordering: animate `[data-flip-id]` children from their previous to their new position. */
export function playFlip(container: HTMLElement, last: Map<string, { x: number; y: number }>) {
  const base = container.getBoundingClientRect();
  const next = new Map<string, { x: number; y: number }>();
  container.querySelectorAll<HTMLElement>("[data-flip-id]").forEach((el) => {
    const id = el.dataset.flipId!;
    const r = el.getBoundingClientRect();
    const pos = { x: r.left - base.left, y: r.top - base.top };
    next.set(id, pos);
    const prev = last.get(id);
    if (prev && (Math.abs(prev.x - pos.x) > 1 || Math.abs(prev.y - pos.y) > 1)) {
      el.animate(
        [{ transform: `translate(${prev.x - pos.x}px, ${prev.y - pos.y}px)` }, { transform: "none" }],
        { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
  });
  last.clear();
  next.forEach((v, k) => last.set(k, v));
}
