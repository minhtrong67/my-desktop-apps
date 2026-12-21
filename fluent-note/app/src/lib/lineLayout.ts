/** Top position of every logical line of a textarea. With word wrap the heights are measured in a hidden mirror,
 *  and only the lines that changed since the last call are measured again. */
export function createLineLayout() {
  let lines: string[] = [];
  let heights: number[] = [];
  let style = "";

  return (ta: HTMLTextAreaElement, wrap: boolean) => {
    const cs = getComputedStyle(ta);
    const lh = parseFloat(cs.lineHeight) || 24;
    const pad = parseFloat(cs.paddingTop) || 0;
    const next = ta.value.split("\n");
    if (!wrap) return { lines: next, tops: null, lh, pad };

    const width = Math.max(0, ta.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
    const key = `${width}|${cs.font}|${lh}`;
    if (key !== style) {
      style = key;
      lines = [];
      heights = [];
    }
    // unchanged lines at the start and at the end keep their height
    const max = Math.min(lines.length, next.length);
    let head = 0;
    while (head < max && lines[head] === next[head]) head++;
    let tail = 0;
    while (tail < max - head && lines[lines.length - 1 - tail] === next[next.length - 1 - tail]) tail++;

    let fresh: number[] = [];
    if (head + tail < next.length) {
      const m = document.createElement("div");
      m.className = "editor-text";
      m.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;padding:0;width:${width}px;white-space:pre-wrap;overflow-wrap:break-word;`;
      for (let i = head; i < next.length - tail; i++) m.appendChild(document.createElement("div")).textContent = next[i] || " ";
      ta.parentElement?.appendChild(m);
      fresh = Array.from(m.children, (c) => c.getBoundingClientRect().height);
      m.remove();
    }
    heights = heights.slice(0, head).concat(fresh, heights.slice(heights.length - tail));
    lines = next;

    const tops = new Array<number>(next.length);
    for (let i = 0, y = 0; i < next.length; i++) {
      tops[i] = y;
      y += heights[i];
    }
    return { lines: next, tops, lh, pad };
  };
}

/** Index of the line at height `y` (binary search when lines wrap). */
export function lineAtY(y: number, count: number, lh: number, tops: number[] | null) {
  if (!tops) return Math.max(0, Math.min(count - 1, Math.floor(y / lh)));
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tops[mid] <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
