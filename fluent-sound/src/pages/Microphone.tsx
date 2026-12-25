import { Mic, Radio } from "@lucide/solid";
import { createEffect, createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { AppIcon } from "../components/audio/AppIcon";
import { AudioMeter } from "../components/audio/AudioMeter";
import { DeviceCard } from "../components/audio/DeviceCard";
import { MicMeter } from "../components/audio/MicMeter";
import { VolumeControl } from "../components/audio/VolumeControl";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Switch } from "../components/common/Switch";
import { audioService } from "../services/audioService";
import { errorMessage } from "../services/ipc";
import { events } from "../services/events";
import { useApp } from "../stores/context";

export function Microphone() {
  const app = useApp();
  const [monitor, setMonitor] = createSignal(true);
  const [target, setTarget] = createSignal<string | null>(null); // null = default input
  const [running, setRunning] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const inputs = createMemo(() => app.recordingDevices());
  const defaultInput = createMemo(() => app.devices.recording.find((d) => d.isDefault && d.state === "active"));
  const monitored = createMemo(() => (target() ? app.devices.recording.find((d) => d.id === target()) : defaultInput()));
  const others = createMemo(() => inputs().filter((d) => d.id !== defaultInput()?.id));

  // Capture only runs while this page is open, monitoring is on and the window is visible.
  const wanted = createMemo(() => monitor() && app.windowVisible() && !!monitored() && monitored()!.state === "active");
  let seq = 0;
  async function sync(on: boolean, id: string | null) {
    const mine = ++seq;
    try {
      if (on) {
        await audioService.startMic(id);
        if (mine === seq) { setRunning(true); setError(null); }
      } else {
        await audioService.stopMic();
        if (mine === seq) setRunning(false);
      }
    } catch (e) {
      if (mine === seq) { setRunning(false); setError(errorMessage(e)); }
    }
  }

  onSettled(() => {
    const off = events.micStopped((reason) => { setRunning(false); setError(reason); });
    return () => { off(); seq++; audioService.stopMic().catch(() => {}); };
  });
  // Re-evaluate whenever the wanted state or the monitored device changes.
  createEffect(
    () => [wanted(), target(), monitored()?.id] as const,
    ([on, tgt]) => { sync(on, tgt); },
  );

  return (
    <div class="flex flex-col gap-4">
      <Show
        when={monitored()}
        fallback={<EmptyState icon={<Mic size={26} />} title="No microphone" message="Connect or enable one to see its level." />}
      >
        {(m) => (
          <section class="card flex flex-col gap-3" style={{ padding: "calc(var(--pad) + 4px)" }}>
            <div class="flex items-center gap-3">
              <div class="grid h-11 w-11 flex-none place-items-center rounded-xl text-accent" style={{ background: "var(--accent-soft)" }}><Mic size={22} /></div>
              <div class="min-w-0 flex-1">
                <div class="truncate text-[16px] font-semibold" data-tip={m().name}>{m().name}</div>
                <div class="flex items-center gap-1.5 overflow-hidden">
                  <Show when={m().isDefault} fallback={<span class="pill">Selected</span>}><span class="pill pill-accent">Default</span></Show>
                  <span class="pill pill-success">Connected</span>
                  <Show when={running()}><span class="pill pill-danger"><Radio size={10} />Live</span></Show>
                </div>
              </div>
              <label class="flex flex-none items-center gap-2 text-[13px]">Meter <Switch label="Live microphone meter" checked={monitor()} onChange={setMonitor} /></label>
            </div>
            <MicMeter active={running()} />
            <Show when={error()}><div class="text-[13px] text-danger">{error()}</div></Show>
            <VolumeControl value={m().volume} muted={m().muted} scope="device" label={`${m().name} level`} onVolume={(v) => app.setDeviceVolume(m(), v)} onMute={(x) => app.setDeviceMute(m(), x)} />
            <div class="flex flex-wrap gap-2">
              <Button size="sm" disabled={m().isDefault} onClick={() => app.setDefaultDevice(m())}>{m().isDefault ? "Default device" : "Set default"}</Button>
              <Button size="sm" disabled={m().isDefaultCommunications} onClick={() => app.setDefaultDevice(m(), true)}>{m().isDefaultCommunications ? "Communications default" : "Set for communications"}</Button>
            </div>
          </section>
        )}
      </Show>

      <Show when={others().length > 0}>
        <section>
          <h3 class="m-0 mb-2 px-1 text-[13px] font-semibold text-fg-2">Other input devices</h3>
          <div class="grid gap-3" style={{ "grid-template-columns": "repeat(auto-fill, minmax(340px, 1fr))" }}>
            <For each={others()}>
              {(d) => (
                <DeviceCard
                  device={d} onVolume={(v) => app.setDeviceVolume(d, v)} onMute={(x) => app.setDeviceMute(d, x)}
                  onSetDefault={() => app.setDefaultDevice(d)}
                  extra={<Button size="sm" disabled={d.state !== "active" || target() === d.id} onClick={() => setTarget(d.id)}>{target() === d.id ? "Showing level" : "Show level"}</Button>}
                />
              )}
            </For>
          </div>
          <Show when={target()}><div class="mt-2"><Button size="sm" variant="subtle" onClick={() => setTarget(null)}>Back to default input</Button></div></Show>
        </section>
      </Show>

      <section>
        <h3 class="m-0 mb-1 px-1 text-[13px] font-semibold text-fg-2">Apps using a microphone</h3>
        <p class="m-0 mb-2 px-1 text-[12px] text-fg-3">Read-only. Windows has no per-app microphone volume.</p>
        <Show when={app.sessions.capture.length > 0} fallback={<div class="card px-4 py-6 text-center text-[13px] text-fg-3">No app is using a microphone.</div>}>
          <div class="card divide-y divide-stroke overflow-hidden">
            <For each={app.sessions.capture}>
              {(a) => (
                <div class="flex items-center gap-3 px-4 py-2.5">
                  <AppIcon name={a.name} icon={a.icon} size={30} />
                  <div class="min-w-0 flex-1"><div class="truncate font-semibold">{a.name}</div><div class="truncate text-[12px] text-fg-3">{a.processName} · PID {a.pids.join(", ")} · {a.deviceName}</div></div>
                  <div class="w-[120px]"><AudioMeter id={a.id} /></div>
                  <span class={["pill", { "pill-success": a.state === "active" }]}>{a.state === "active" ? "Capturing" : "Idle"}</span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </section>
    </div>
  );
}
