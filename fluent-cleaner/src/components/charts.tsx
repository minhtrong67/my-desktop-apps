import { useEffect, useMemo, useRef, useState } from "react";
import type { Viz } from "../lib/api";
import { fmtSize, hueOf, pct } from "../lib/format";
import { useTip } from "./ui";

function colorFor(hue: number, depth: number, kind: number, dark: boolean): string {
  if (kind === 1) return dark ? "hsl(210 8% 42%)" : "hsl(210 10% 62%)";
  if (kind === 2) return dark ? "hsl(210 4% 34%)" : "hsl(210 4% 72%)";
  const l = dark ? 46 + depth * 5 : 50 + depth * 5;
  return `hsl(${hue} ${dark ? 48 : 58}% ${Math.min(l, 76)}%)`;
}

const isDark = () => document.documentElement.dataset.theme === "dark";

// ---------- sunburst ----------

interface Arc {
  v: Viz;
  depth: number;
  a0: number;
  a1: number;
  hue: number;
}

function layoutArcs(root: Viz): Arc[] {
  const out: Arc[] = [];
  const walk = (v: Viz, depth: number, a0: number, a1: number, hue: number) => {
    if (depth > 0) out.push({ v, depth, a0, a1, hue });
    if (!v.children.length || v.size <= 0) return;
    let cur = a0;
    for (const c of v.children) {
      const span = ((a1 - a0) * c.size) / v.size;
      const h = depth === 0 ? hueOf(c.name) : hue;
      if (span > 0.004) walk(c, depth + 1, cur, cur + span, h);
      cur += span;
    }
  };
  walk(root, 0, 0, Math.PI * 2, 210);
  return out;
}

function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  if (a1 - a0 >= Math.PI * 2 - 1e-4) a1 = a0 + Math.PI * 2 - 1e-4;
  const p = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x0, y0] = p(r1, a0);
  const [x1, y1] = p(r1, a1);
  const [x2, y2] = p(r0, a1);
  const [x3, y3] = p(r0, a0);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`;
}

export function Sunburst({ data, onOpen, onUp, canGoUp }: { data: Viz; onOpen: (id: number) => void; onUp: () => void; canGoUp: boolean }) {
  const arcs = useMemo(() => layoutArcs(data), [data]);
  const tip = useTip();
  const dark = isDark();
  const levels = Math.max(1, ...arcs.map((a) => a.depth));
  const size = 560;
  const c = size / 2;
  const hole = 62;
  const ring = (c - 6 - hole) / Math.max(levels, 4);

  return (
    <div className="viz-box">
      <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" style={{ maxWidth: 640 }}>
        {arcs.map((a, i) => {
          const r0 = hole + (a.depth - 1) * ring;
          const r1 = r0 + ring - 1;
          const clickable = a.v.kind === 0 && a.v.id !== data.id;
          return (
            <path
              key={i}
              d={arcPath(c, c, r0, r1, a.a0, a.a1)}
              fill={colorFor(a.hue, a.depth, a.v.kind, dark)}
              stroke="var(--layer)"
              strokeWidth="1"
              style={{ cursor: clickable ? "pointer" : "default" }}
              onClick={() => clickable && onOpen(a.v.id)}
              onMouseMove={(e) =>
                tip.show(
                  e,
                  <div>
                    <b>{a.v.name}</b>
                    <div className="muted">
                      {fmtSize(a.v.size)} · {pct(a.v.size, data.size).toFixed(1)}%
                    </div>
                  </div>,
                )
              }
              onMouseLeave={tip.hide}
            />
          );
        })}
        <g style={{ cursor: canGoUp ? "pointer" : "default" }} onClick={() => canGoUp && onUp()}>
          <circle cx={c} cy={c} r={hole - 4} fill="var(--card)" stroke="var(--stroke-strong)" />
          <text x={c} y={c - 4} textAnchor="middle" fill="var(--text)" fontSize="15" fontWeight="600">
            {fmtSize(data.size)}
          </text>
          <text x={c} y={c + 14} textAnchor="middle" fill="var(--text-2)" fontSize="11">
            {canGoUp ? "Click to go up" : "Total"}
          </text>
        </g>
      </svg>
      {tip.el}
    </div>
  );
}

// ---------- treemap ----------

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  v: Viz;
  hue: number;
}

function squarify(items: Viz[], x: number, y: number, w: number, h: number): { v: Viz; x: number; y: number; w: number; h: number }[] {
  const out: { v: Viz; x: number; y: number; w: number; h: number }[] = [];
  const list = items.filter((i) => i.size > 0).sort((a, b) => b.size - a.size);
  let total = list.reduce((s, i) => s + i.size, 0);
  if (!total || w <= 0 || h <= 0) return out;
  let rest = list.slice();
  while (rest.length) {
    const short = Math.min(w, h);
    const scale = (w * h) / total;
    let row: Viz[] = [];
    let rowSum = 0;
    let best = Infinity;
    for (const it of rest) {
      const cand = [...row, it];
      const sum = rowSum + it.size;
      const side = (sum * scale) / short;
      const worst = Math.max(
        ...cand.map((c) => {
          const len = (c.size * scale) / side;
          return Math.max(len / side, side / len);
        }),
      );
      if (worst > best && row.length) break;
      row = cand;
      rowSum = sum;
      best = worst;
    }
    const side = (rowSum * scale) / short;
    let off = 0;
    for (const it of row) {
      const len = (it.size * scale) / side;
      if (w >= h) out.push({ v: it, x, y: y + off, w: side, h: len });
      else out.push({ v: it, x: x + off, y, w: len, h: side });
      off += len;
    }
    if (w >= h) {
      x += side;
      w -= side;
    } else {
      y += side;
      h -= side;
    }
    rest = rest.slice(row.length);
    total -= rowSum;
  }
  return out;
}

export function Treemap({ data, onOpen }: { data: Viz; onOpen: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const tip = useTip();
  const dark = isDark();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const rects = useMemo(() => {
    const out: Rect[] = [];
    if (!box.w || !box.h) return out;
    for (const top of squarify(data.children, 0, 0, box.w, box.h)) {
      const hue = top.v.kind === 0 ? hueOf(top.v.name) : 210;
      out.push({ ...top, hue });
    }
    return out;
  }, [data, box]);

  return (
    <div className="viz-box" style={{ alignItems: "stretch" }}>
      <div ref={ref} style={{ position: "relative", flex: 1 }}>
        {rects.map((r, i) => {
          const showLabel = r.w > 62 && r.h > 34;
          return (
            <div
              key={i}
              className="tm"
              style={{
                left: r.x + 1,
                top: r.y + 1,
                width: Math.max(0, r.w - 2),
                height: Math.max(0, r.h - 2),
                background: colorFor(r.hue, 1, r.v.kind, dark),
                cursor: r.v.kind === 0 ? "pointer" : "default",
              }}
              onClick={() => r.v.kind === 0 && onOpen(r.v.id)}
              onMouseMove={(e) =>
                tip.show(
                  e,
                  <div>
                    <b>{r.v.name}</b>
                    <div className="muted">
                      {fmtSize(r.v.size)} · {pct(r.v.size, data.size).toFixed(1)}%
                    </div>
                  </div>,
                )
              }
              onMouseLeave={tip.hide}
            >
              {showLabel && (
                <>
                  <b>{r.v.name}</b>
                  <span>{fmtSize(r.v.size)}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      {tip.el}
    </div>
  );
}

// ---------- trend line ----------

export function Sparkline({ points, label }: { points: { x: number; y: number }[]; label?: (p: { x: number; y: number }) => string }) {
  const w = 600;
  const h = 120;
  if (points.length < 2) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = (hi - lo || 1) * 0.15;
  const sx = (x: number) => 8 + ((x - x0) / (x1 - x0 || 1)) * (w - 16);
  const sy = (y: number) => h - 10 - ((y - (lo - pad)) / (hi - lo + pad * 2 || 1)) * (h - 20);
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <path d={`${d}L${sx(x1)},${h}L${sx(x0)},${h}Z`} fill="var(--accent)" opacity="0.12" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {points.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3" fill="var(--accent)">
          {label && <title>{label(p)}</title>}
        </circle>
      ))}
    </svg>
  );
}
