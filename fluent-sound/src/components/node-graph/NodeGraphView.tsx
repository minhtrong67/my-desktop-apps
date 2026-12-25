import { createMemo, createSignal, For, Show } from "solid-js";
import { Minus, Plus, Maximize } from "@lucide/solid";
import { useApp } from "../../stores/context";
import { initials } from "../../utils/format";
import { Button } from "../common/Button";
import { EmptyState } from "../common/EmptyState";
import { Network } from "@lucide/solid";

const ROW_APP = 64;
const ROW_DEV = 84;
const W = 920;
const NODE_W = 260;

/** Read-only routing graph: apps (left) → playback devices (right). Wheel = zoom, drag = pan. */
export function NodeGraphView() {
  const app = useApp();
  const [zoom, setZoom] = createSignal(1);
  const [pan, setPan] = createSignal({ x: 0, y: 0 });

  const devices = createMemo(() => app.playbackDevices());
  const apps = createMemo(() => app.apps());
  const height = createMemo(() => Math.max(apps().length * ROW_APP, devices().length * ROW_DEV, 200) + 60);
  const devY = (id: string) => {
    const i = devices().findIndex((d) => d.id === id);
    return i < 0 ? null : 40 + i * ROW_DEV + 32;
  };
  const edges = createMemo(() =>
    apps().flatMap((a, i) => {
      const y2 = devY(a.deviceId);
      if (y2 === null) return [];
      const y1 = 40 + i * ROW_APP + 24;
      const x1 = 20 + NODE_W, x2 = W - 20 - NODE_W;
      const dx = (x2 - x1) * 0.5;
      return [{ id: a.id, active: a.state === "active", d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` }];
    }),
  );

  let dragging: { x: number; y: number } | null = null;
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  return (
    <Show
      when={apps().length > 0 || devices().length > 0}
      fallback={<EmptyState icon={<Network size={26} />} title="Nothing to show" message="Play audio in an app to see its route." />}
    >
      <div class="card relative overflow-hidden" style={{ height: "min(70vh, 640px)" }}>
        <div class="absolute top-2 right-2 z-10 flex gap-1">
          <Button size="sm" icon tip="Zoom in" onClick={() => setZoom((z) => Math.min(2.5, z * 1.2))}><Plus size={14} /></Button>
          <Button size="sm" icon tip="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, z / 1.2))}><Minus size={14} /></Button>
          <Button size="sm" icon tip="Reset view" onClick={reset}><Maximize size={14} /></Button>
        </div>
        <svg
          class="h-full w-full cursor-grab active:cursor-grabbing"
          viewBox={`0 0 ${W} ${height()}`}
          preserveAspectRatio="xMidYMin meet"
          role="img"
          aria-label="Routing graph (read-only)"
          onWheel={(e) => { e.preventDefault(); setZoom((z) => Math.min(2.5, Math.max(0.4, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)))); }}
          onPointerDown={(e) => { dragging = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            if (!dragging) return;
            const k = W / e.currentTarget.getBoundingClientRect().width;
            const dx = (e.clientX - dragging.x) * k, dy = (e.clientY - dragging.y) * k;
            dragging = { x: e.clientX, y: e.clientY };
            setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
          }}
          onPointerUp={() => (dragging = null)}
        >
          <g transform={`translate(${pan().x} ${pan().y}) scale(${zoom()})`} style={{ "transform-origin": `${W / 2}px 0px` }}>
            <For each={edges()} keyed={(e) => e.id}>
              {(e) => <path class={["flow-line", { dim: !e().active }]} d={e().d} />}
            </For>
            <For each={apps()}>
              {(a, i) => (
                <g transform={`translate(20 ${40 + i() * ROW_APP})`}>
                  <rect width={NODE_W} height="48" rx="8" fill="var(--card-hover)" stroke="var(--stroke-strong)" />
                  <Show when={a.icon} fallback={<><circle cx="26" cy="24" r="14" fill="var(--accent-soft)" /><text x="26" y="28" text-anchor="middle" fill="var(--accent)" font-size="11" font-weight="700">{initials(a.name)}</text></>}>
                    <image href={a.icon!} x="12" y="10" width="28" height="28" />
                  </Show>
                  <text x="52" y="21" fill="var(--fg)" font-size="13" font-weight="600">{a.name.length > 24 ? `${a.name.slice(0, 23)}…` : a.name}</text>
                  <text x="52" y="38" fill="var(--fg-3)" font-size="11">{a.state === "active" ? "Playing" : a.state === "muted" ? "Muted" : "Idle"} · {a.processName}</text>
                  <circle cx={NODE_W} cy="24" r="5" fill="var(--accent)" />
                </g>
              )}
            </For>
            <For each={devices()}>
              {(d, i) => (
                <g transform={`translate(${W - 20 - NODE_W} ${40 + i() * ROW_DEV})`} opacity={d.state === "active" ? 1 : 0.5}>
                  <rect width={NODE_W} height="64" rx="8" fill="var(--card-hover)" stroke={d.isDefault ? "var(--accent)" : "var(--stroke-strong)"} stroke-width={d.isDefault ? 2 : 1} />
                  <circle cx="0" cy="32" r="5" fill="var(--accent)" />
                  <text x="16" y="26" fill="var(--fg)" font-size="13" font-weight="600">{d.name.length > 30 ? `${d.name.slice(0, 29)}…` : d.name}</text>
                  <text x="16" y="46" fill="var(--fg-3)" font-size="11">
                    {d.state === "active" ? `${app.routedCount()[d.id] ?? 0} app${app.routedCount()[d.id] === 1 ? "" : "s"}` : "Disconnected"}{d.isDefault ? " · Default" : ""}{d.muted ? " · Muted" : ""}
                  </text>
                </g>
              )}
            </For>
          </g>
        </svg>
      </div>
      <p class="mt-2 text-[12px] text-fg-3">Read-only. Change routes in Matrix view.</p>
    </Show>
  );
}
