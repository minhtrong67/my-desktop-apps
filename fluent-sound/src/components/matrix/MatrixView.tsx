import { ChevronsDownUp, ChevronsUpDown, ArrowRight } from "@lucide/solid";
import { createEffect, createMemo, createSignal, createStore, For, onSettled, Show } from "solid-js";
import type { AppAudio } from "../../types";
import { playFlip } from "../../utils/flip";
import { useApp } from "../../stores/context";
import { AppIcon } from "../audio/AppIcon";
import { ApplicationCard } from "../audio/ApplicationCard";
import { DeviceCard } from "../audio/DeviceCard";
import { Button } from "../common/Button";
import { EmptyState } from "../common/EmptyState";
import { Speaker } from "@lucide/solid";

interface Group {
  deviceId: string;
  deviceName: string;
  apps: AppAudio[];
}
interface Line {
  id: string;
  d: string;
  dim: boolean;
}

export function MatrixView() {
  const app = useApp();
  let container: HTMLDivElement | undefined;
  let ghost: HTMLDivElement | undefined;
  const flipState = new Map<string, { x: number; y: number }>();

  const [collapsed, setCollapsed] = createStore<Record<string, boolean>>({});
  const [lines, setLines] = createSignal<Line[]>([]);
  const [drag, setDrag] = createSignal<AppAudio | null>(null);
  const [hover, setHover] = createSignal<string | null>(null);

  const groups = createMemo<Group[]>(() => {
    const order = new Map(app.playbackDevices().map((d, i) => [d.id, i]));
    const by = new Map<string, Group>();
    for (const a of app.apps()) {
      let g = by.get(a.deviceId);
      if (!g) by.set(a.deviceId, (g = { deviceId: a.deviceId, deviceName: a.deviceName, apps: [] }));
      g.apps.push(a);
    }
    return [...by.values()].sort(
      (a, b) => (order.get(a.deviceId) ?? 999) - (order.get(b.deviceId) ?? 999) || a.deviceName.localeCompare(b.deviceName),
    );
  });

  // ── connection lines ──
  let raf = 0;
  function measure() {
    raf = 0;
    if (!container) return;
    const base = container.getBoundingClientRect();
    const out: Line[] = [];
    for (const g of groups()) {
      const target = container.querySelector<HTMLElement>(`[data-device-id="${CSS.escape(g.deviceId)}"]`);
      if (!target) continue;
      const t = target.getBoundingClientRect();
      const origins: { id: string; el: HTMLElement | null; dim: boolean }[] = collapsed[g.deviceId]
        ? [{ id: `g:${g.deviceId}`, el: container.querySelector<HTMLElement>(`[data-stack="${CSS.escape(g.deviceId)}"]`), dim: false }]
        : g.apps.map((a) => ({ id: a.id, el: container!.querySelector<HTMLElement>(`[data-app-id="${CSS.escape(a.id)}"]`), dim: a.state !== "active" }));
      for (const o of origins) {
        if (!o.el) continue;
        const r = o.el.getBoundingClientRect();
        const x1 = r.right - base.left, y1 = r.top + r.height / 2 - base.top;
        const x2 = t.left - base.left, y2 = t.top + t.height / 2 - base.top;
        const dx = Math.max(30, (x2 - x1) * 0.5);
        out.push({ id: o.id, dim: o.dim, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` });
      }
    }
    setLines(out);
  }
  const scheduleMeasure = () => {
    if (!raf) raf = requestAnimationFrame(measure);
  };

  createEffect(
    () => [
      groups().map((g) => `${g.deviceId}:${g.apps.map((a) => a.id).join(",")}:${collapsed[g.deviceId] ? 1 : 0}`).join("|"),
      app.playbackDevices().map((d) => d.id).join(","),
    ],
    () => {
      if (container) playFlip(container, flipState);
      scheduleMeasure();
      window.setTimeout(scheduleMeasure, 280); // after FLIP / layout transitions settle
    },
  );

  onSettled(() => {
    const ro = new ResizeObserver(scheduleMeasure);
    if (container) ro.observe(container);
    window.addEventListener("resize", scheduleMeasure);
    scheduleMeasure();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      if (raf) cancelAnimationFrame(raf);
    };
  });

  // ── pointer-based drag & drop (app card → device card) ──
  function startDrag(a: AppAudio, e: PointerEvent) {
    if (e.button !== 0 || app.busy[a.id]) return;
    e.preventDefault();
    setDrag(a);
    const place = (x: number, y: number) => {
      if (ghost) { ghost.style.left = `${x}px`; ghost.style.top = `${y}px`; }
    };
    place(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => {
      place(ev.clientX, ev.clientY);
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-device-id]");
      setHover(hit?.dataset.deviceId ?? null);
    };
    const end = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      const target = hover();
      setDrag(null);
      setHover(null);
      if (commit && target) app.routeApp(a, target);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const key = (ev: KeyboardEvent) => ev.key === "Escape" && end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
  }

  const allCollapsed = () => groups().length > 0 && groups().every((g) => collapsed[g.deviceId] || g.apps.length < 2);
  function toggleAll() {
    const next = !allCollapsed();
    setCollapsed((c) => { for (const g of groups()) c[g.deviceId] = next; });
  }

  return (
    <div>
      <div class="mb-3 flex items-center justify-between">
        <p class="m-0 text-[13px] text-fg-3">Drag an app onto a device, or use its Output menu.</p>
        <Button size="sm" onClick={toggleAll} disabled={groups().length === 0}>
          {allCollapsed() ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}
          {allCollapsed() ? "Expand all" : "Stack all"}
        </Button>
      </div>

      <Show
        when={app.apps().length > 0 || app.playbackDevices().length > 0}
        fallback={<EmptyState icon={<Speaker size={26} />} title="Nothing to show" message="No devices or apps match the filter." />}
      >
        <div ref={(el) => (container = el)} class="relative grid" style={{ "grid-template-columns": "minmax(0,1fr) minmax(40px,10%) minmax(0,1fr)" }}>
          <svg class="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <For each={lines()} keyed={(l) => l.id}>
              {(l) => <path class={["flow-line", { dim: l().dim }]} d={l().d} />}
            </For>
          </svg>

          {/* Applications grouped by output device */}
          <div class="flex flex-col gap-5">
            <Show when={app.apps().length === 0}>
              <EmptyState icon={<ArrowRight size={24} />} title="No apps playing" message="Apps appear here when they play sound." />
            </Show>
            <For each={groups()} keyed={(g) => g.deviceId}>
              {(g) => (
                <section class="flex flex-col gap-2" aria-label={`Applications on ${g().deviceName}`}>
                  <div class="flex items-center justify-between px-1">
                    <div class="truncate text-[12px] font-semibold uppercase tracking-wide text-fg-3">{g().deviceName}</div>
                    <Show when={g().apps.length > 1}>
                      <Button variant="subtle" size="sm" onClick={() => setCollapsed((c) => { c[g().deviceId] = !c[g().deviceId]; })}>
                        {collapsed[g().deviceId] ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}
                        {collapsed[g().deviceId] ? `Expand (${g().apps.length})` : "Stack"}
                      </Button>
                    </Show>
                  </div>
                  <Show
                    when={!collapsed[g().deviceId]}
                    fallback={
                      <div class="card flex items-center gap-3 p-3" data-stack={g().deviceId} data-flip-id={`stack:${g().deviceId}`}>
                        <div class="flex -space-x-3">
                          <For each={g().apps.slice(0, 4)}>{(a) => <div class="rounded-lg ring-2" style={{ "--tw-ring-color": "var(--bg-solid)" }}><AppIcon name={a.name} icon={a.icon} size={32} /></div>}</For>
                        </div>
                        <div class="min-w-0 text-[13px]"><span class="font-semibold">{g().apps.length} apps</span><div class="truncate text-[12px] text-fg-3">{g().apps.map((a) => a.name).join(", ")}</div></div>
                      </div>
                    }
                  >
                    <For each={g().apps}>
                      {(a) => (
                        <ApplicationCard
                          app={a}
                          devices={app.playbackDevices()}
                          busy={!!app.busy[a.id]}
                          dragging={drag()?.id === a.id}
                          routingEnabled={app.routingCap()?.supported ?? false}
                          onVolume={(v) => app.setAppVolume(a, v)}
                          onMute={(m) => app.setAppMute(a, m)}
                          onRoute={(id) => app.routeApp(a, id)}
                          onHandleDown={(e) => startDrag(a, e)}
                        />
                      )}
                    </For>
                  </Show>
                </section>
              )}
            </For>
          </div>

          <div />

          {/* Output devices */}
          <div class="flex flex-col gap-3">
            <div class="px-1 text-[12px] font-semibold uppercase tracking-wide text-fg-3">Output devices</div>
            <For each={app.playbackDevices()}>
              {(d) => (
                <DeviceCard
                  device={d}
                  routedApps={app.routedCount()[d.id] ?? 0}
                  dropState={hover() === d.id ? "hover" : drag() && d.state === "active" ? "ready" : "idle"}
                  onVolume={(v) => app.setDeviceVolume(d, v)}
                  onMute={(m) => app.setDeviceMute(d, m)}
                  onSetDefault={() => app.setDefaultDevice(d)}
                />
              )}
            </For>
          </div>
        </div>
      </Show>

      <Show when={drag()}>
        {(a) => (
          <div ref={(el) => (ghost = el)} class="drag-ghost card flex items-center gap-2 px-3 py-2" style={{ background: "var(--bg-solid)" }}>
            <AppIcon name={a().name} icon={a().icon} size={28} />
            <span class="font-semibold">{a().name}</span>
          </div>
        )}
      </Show>
    </div>
  );
}
