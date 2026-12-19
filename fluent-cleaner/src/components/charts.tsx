import { useEffect, useMemo, useRef, useState } from "react";
import type { Viz } from "../lib/api";
import { fmtSize, PALETTE, pct } from "../lib/format";
import { useT } from "../lib/settings";
import { useTip } from "./ui";

const GREY = "#7a8594";
const GREY_LIGHT = "#a9b1bd";

/** Colour of the i-th child of the folder being shown. Shared by chart and legend. */
export function vizColor(v: Viz, index: number): string {
  if (v.kind === 1) return GREY;
  if (v.kind === 2) return GREY_LIGHT;
  return PALETTE[index % PALETTE.length];
}

// ---------- sunburst ----------

interface Arc {
  v: Viz;
  depth: number;
  a0: number;
  a1: number;
  color: string;
}

function layoutArcs(root: Viz): Arc[] {
  const out: Arc[] = [];
  const walk = (v: Viz, depth: number, a0: number, a1: number, color: string) => {
    if (depth > 0) out.push({ v, depth, a0, a1, color });
    if (!v.children.length || v.size <= 0) return;
    let cur = a0;
    v.children.forEach((c, i) => {
      const span = ((a1 - a0) * c.size) / v.size;
      const col = depth === 0 ? vizColor(c, i) : c.kind !== 0 ? vizColor(c, 0) : color;
      if (span > 0.004) walk(c, depth + 1, cur, cur + span, col);
      cur += span;
    });
  };
  walk(root, 0, 0, Math.PI * 2, GREY);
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
  const t = useT();
  const arcs = useMemo(() => layoutArcs(data), [data]);
  const tip = useTip();
  const levels = Math.max(4, ...arcs.map((a) => a.depth));
  const size = 600;
  const c = size / 2;
  const hole = 74;
  const ring = (c - 8 - hole) / levels;

  return (
    <div className="viz-box">
      <svg viewBox={`0 0 ${size} ${size}`} style={{ height: "100%", width: "100%", maxWidth: 680 }}>
        {arcs.map((a, i) => {
          const r0 = hole + (a.depth - 1) * ring;
          const r1 = r0 + ring - 1.5;
          const link = a.v.kind === 0 && a.v.id !== data.id;
          return (
            <path
              key={i}
              d={arcPath(c, c, r0, r1, a.a0, a.a1)}
              fill={a.color}
              fillOpacity={a.v.kind !== 0 ? 0.75 : Math.max(0.42, 1 - (a.depth - 1) * 0.17)}
              stroke="var(--card-solid)"
              strokeWidth="1.2"
              style={{ cursor: link ? "pointer" : "default", transition: "fill-opacity 0.1s" }}
              onClick={() => link && onOpen(a.v.id)}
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
          <circle cx={c} cy={c} r={hole - 6} fill="var(--card-solid)" stroke="var(--stroke-strong)" />
          <text x={c} y={c - 2} textAnchor="middle" fill="var(--text)" fontSize="22" fontWeight="600">
            {fmtSize(data.size)}
          </text>
          <text x={c} y={c + 20} textAnchor="middle" fill="var(--text-2)" fontSize="12">
            {canGoUp ? t("Back") : t("Total")}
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
  color: string;
}

function squarify(items: { v: Viz; i: number }[], x: number, y: number, w: number, h: number) {
  const out: { v: Viz; i: number; x: number; y: number; w: number; h: number }[] = [];
  let rest = items.filter((it) => it.v.size > 0).sort((a, b) => b.v.size - a.v.size);
  let total = rest.reduce((s, it) => s + it.v.size, 0);
  if (!total || w <= 0 || h <= 0) return out;
  while (rest.length) {
    const short = Math.min(w, h);
    const scale = (w * h) / total;
    let row: typeof rest = [];
    let rowSum = 0;
    let best = Infinity;
    for (const it of rest) {
      const cand = [...row, it];
      const sum = rowSum + it.v.size;
      const side = (sum * scale) / short;
      const worst = Math.max(
        ...cand.map((c) => {
          const len = (c.v.size * scale) / side;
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
      const len = (it.v.size * scale) / side;
      if (w >= h) out.push({ ...it, x, y: y + off, w: side, h: len });
      else out.push({ ...it, x: x + off, y, w: len, h: side });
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

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const rects = useMemo<Rect[]>(() => {
    if (!box.w || !box.h) return [];
    return squarify(
      data.children.map((v, i) => ({ v, i })),
      0,
      0,
      box.w,
      box.h,
    ).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, v: r.v, color: vizColor(r.v, r.i) }));
  }, [data, box]);

  return (
    <div className="viz-box" style={{ alignItems: "stretch" }}>
      <div ref={ref} style={{ position: "relative", flex: 1 }}>
        {rects.map((r, i) => {
          const link = r.v.kind === 0;
          return (
            <div
              key={i}
              className={`tm ${link ? "link" : ""}`}
              style={{
                left: r.x + 1,
                top: r.y + 1,
                width: Math.max(0, r.w - 2),
                height: Math.max(0, r.h - 2),
                background: r.color,
                opacity: link ? 1 : 0.8,
                cursor: link ? "pointer" : "default",
              }}
              onClick={() => link && onOpen(r.v.id)}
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
              {r.w > 64 && r.h > 36 && (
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
  const h = 130;
  if (points.length < 2) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = (hi - lo || 1) * 0.18;
  const sx = (x: number) => 10 + ((x - x0) / (x1 - x0 || 1)) * (w - 20);
  const sy = (y: number) => h - 12 - ((y - (lo - pad)) / (hi - lo + pad * 2 || 1)) * (h - 24);
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: "100%", height: 130, display: "block" }}>
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d}L${sx(x1)},${h}L${sx(x0)},${h}Z`} fill="url(#spark)" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3.5" fill="var(--card-solid)" stroke="var(--accent)" strokeWidth="2">
          {label && <title>{label(p)}</title>}
        </circle>
      ))}
    </svg>
  );
}
