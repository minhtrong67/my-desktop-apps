import { Headphones, Mic, Trash2 } from "@lucide/solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { DeviceCard, DeviceIcon } from "../components/audio/DeviceCard";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Segmented } from "../components/common/Segmented";
import { useApp } from "../stores/context";
import { timeAgo } from "../utils/format";

export function AudioDevices() {
  const app = useApp();
  const [tab, setTab] = createSignal<"playback" | "recording">("playback");
  const list = createMemo(() => (tab() === "playback" ? app.playbackDevices() : app.recordingDevices()));
  const offline = createMemo(() => {
    const present = new Set([...app.devices.playback, ...app.devices.recording].filter((d) => d.state === "active").map((d) => d.id));
    const q = app.search().trim().toLowerCase();
    return app.prefs.knownDevices.filter((k) => !present.has(k.id) && (k.flow === "render") === (tab() === "playback") && (!q || k.name.toLowerCase().includes(q)));
  });

  return (
    <div class="flex flex-col gap-4">
      <div class="flex items-center gap-2">
        <Segmented
          label="Device type"
          value={tab()}
          onChange={setTab}
          options={[
            { value: "playback", label: `Playback (${app.devices.playback.length})`, icon: () => <Headphones size={14} /> },
            { value: "recording", label: `Recording (${app.devices.recording.length})`, icon: () => <Mic size={14} /> },
          ]}
        />
      </div>

      <Show when={list().length > 0} fallback={<EmptyState icon={<Headphones size={26} />} title="No devices" message={app.settings.activeOnly ? "Switch to “All devices” to see offline ones." : "Windows reports none."} />}>
        <div class="grid gap-3" style={{ "grid-template-columns": "repeat(auto-fill, minmax(340px, 1fr))" }}>
          <For each={list()}>
            {(d) => (
              <DeviceCard
                device={d}
                detailed
                routedApps={d.flow === "render" ? app.routedCount()[d.id] ?? 0 : undefined}
                onVolume={(v) => app.setDeviceVolume(d, v)}
                onMute={(m) => app.setDeviceMute(d, m)}
                onSetDefault={() => app.setDefaultDevice(d)}
                onSetDefaultComms={() => app.setDefaultDevice(d, true)}
              />
            )}
          </For>
        </div>
      </Show>

      <Show when={offline().length > 0}>
        <section>
          <h3 class="m-0 mb-1 px-1 text-[13px] font-semibold text-fg-2">Offline devices</h3>
          <p class="m-0 mb-2 px-1 text-[12px] text-fg-3">Saved settings return when the device reconnects.</p>
          <div class="card divide-y divide-stroke overflow-hidden">
            <For each={offline()}>
              {(k) => (
                <div class="flex items-center gap-3 px-4 py-2.5">
                  <div class="text-fg-3"><DeviceIcon kind={k.kind} /></div>
                  <div class="min-w-0 flex-1"><div class="truncate">{k.name}</div><div class="text-[12px] text-fg-3">Last seen {timeAgo(k.lastSeen)}</div></div>
                  <Button size="sm" variant="danger" onClick={() => app.forgetDevice(k.id)}><Trash2 size={14} />Remove</Button>
                </div>
              )}
            </For>
          </div>
        </section>
      </Show>
    </div>
  );
}
