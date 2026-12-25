import { AppWindow, ChevronDown, ChevronRight, Volume2, VolumeX } from "@lucide/solid";
import { createSignal, For, Show } from "solid-js";
import { AppIcon } from "../components/audio/AppIcon";
import { AudioMeter } from "../components/audio/AudioMeter";
import { VolumeControl } from "../components/audio/VolumeControl";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { useApp } from "../stores/context";
import { pct } from "../utils/format";

export function AppSessions() {
  const app = useApp();
  const [open, setOpen] = createSignal<Record<string, boolean>>({});
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  return (
    <div class="flex flex-col gap-3">
      <div class="flex items-center gap-2">
        <p class="m-0 flex-1 text-[13px] text-fg-3">Per-app volume. Device volume is under Audio Devices.</p>
        <Button size="sm" onClick={() => app.muteAll(true)}><VolumeX size={14} />Mute all</Button>
        <Button size="sm" onClick={() => app.muteAll(false)}><Volume2 size={14} />Unmute all</Button>
      </div>

      <Show when={app.apps().length > 0} fallback={<EmptyState icon={<AppWindow size={26} />} title="No audio sessions" message={app.settings.activeOnly ? "Switch to “All devices” to see idle apps." : "Apps appear when they play sound."} />}>
        <div class="flex flex-col gap-2">
          <For each={app.apps()}>
            {(a) => (
              <div class="card overflow-hidden">
                <div class="flex items-center gap-3" style={{ padding: "var(--pad)" }}>
                  <button class="btn btn-subtle btn-icon btn-sm" aria-expanded={open()[a.id] ? "true" : "false"} aria-label={`Show sessions of ${a.name}`} onClick={() => toggle(a.id)}>
                    {open()[a.id] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  <AppIcon name={a.name} icon={a.icon} size={34} />
                  <div class="min-w-0 flex-1">
                    <div class="truncate font-semibold">{a.name}</div>
                    <div class="truncate text-[12px] text-fg-3">{a.processName} · {a.deviceName}</div>
                  </div>
                  <div class="w-[250px] flex-none">
                    <VolumeControl value={a.volume} muted={a.muted} scope="session" label={`${a.name} volume`} onVolume={(v) => app.setAppVolume(a, v)} onMute={(m) => app.setAppMute(a, m)} />
                  </div>
                  <div class="w-[64px] flex-none"><AudioMeter id={a.id} muted={a.muted} /></div>
                  <span class={["pill w-[60px] justify-center", { "pill-success": a.state === "active", "pill-warning": a.state === "muted" }]}>{a.state === "active" ? "Active" : a.state === "muted" ? "Muted" : "Inactive"}</span>
                </div>
                <Show when={open()[a.id]}>
                  <div class="anim-fade border-t border-stroke px-4 py-2 text-[12px]" style={{ background: "var(--subtle)" }}>
                    <div class="mb-1 text-fg-3">Executable: <span class="font-mono">{a.exeKey}</span></div>
                    <div class="mb-2 text-fg-3">{a.routed ? "Custom output" : "Default output"} · {a.pids.length} process{a.pids.length === 1 ? "" : "es"} · {a.sessions.length} session{a.sessions.length === 1 ? "" : "s"}</div>
                    <For each={a.sessions}>
                      {(s) => (
                        <div class="flex items-center gap-3 py-0.5">
                          <span class="w-[70px] text-fg-3">PID {s.pid || "—"}</span>
                          <span class={["pill", { "pill-success": s.state === "active" }]}>{s.state}</span>
                          <span class="text-fg-2">{s.muted ? "muted" : pct(s.volume)}</span>
                          {s.isSystem && <span class="pill">system sounds</span>}
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
