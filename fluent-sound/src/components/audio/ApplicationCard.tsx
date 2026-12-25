import { GripVertical, Layers } from "@lucide/solid";
import { Show } from "solid-js";
import type { AppAudio, AudioDevice } from "../../types";
import { Select } from "../common/Select";
import { AppIcon } from "./AppIcon";
import { AudioMeter } from "./AudioMeter";
import { VolumeControl } from "./VolumeControl";

interface Props {
  app: AppAudio;
  devices: AudioDevice[];
  busy?: boolean;
  dragging?: boolean;
  routingEnabled: boolean;
  onVolume: (v: number) => void;
  onMute: (m: boolean) => void;
  onRoute: (deviceId: string) => void;
  onHandleDown?: (e: PointerEvent) => void;
}

const STATE_LABEL: Record<string, string> = { active: "Active", inactive: "Inactive", muted: "Muted" };

export function ApplicationCard(props: Props) {
  const state = () => props.app.state;
  return (
    <div
      class={["card card-hover flex flex-col gap-2 p-3", { "opacity-40": props.dragging }]}
      data-app-id={props.app.id}
      data-flip-id={props.app.id}
      style={{ padding: "var(--pad)" }}
    >
      <div class="flex items-center gap-3">
        <Show when={props.onHandleDown}>
          <button
            type="button"
            class="tip -ml-1 grid h-8 w-5 flex-none cursor-grab touch-none place-items-center rounded text-fg-3 hover:bg-subtle active:cursor-grabbing"
            data-tip="Drag to a device"
            aria-label={`Drag ${props.app.name} to an output device`}
            disabled={!props.routingEnabled || props.busy}
            onPointerDown={(e) => props.onHandleDown!(e)}
          >
            <GripVertical size={16} />
          </button>
        </Show>
        <AppIcon name={props.app.name} icon={props.app.icon} />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold" title={props.app.name}>{props.app.name}</span>
            <span class={["pill", { "pill-success": state() === "active", "pill-warning": state() === "muted" }]}>{STATE_LABEL[state()]}</span>
            <Show when={props.app.sessions.length > 1}>
              <span class="pill tip" data-tip={`${props.app.sessions.length} sessions, controlled together`}><Layers size={11} />{props.app.sessions.length}</span>
            </Show>
          </div>
          <div class="truncate text-[12px] text-fg-3" title={props.app.pids.join(", ")}>
            {props.app.processName} · PID {props.app.pids.length > 3 ? `${props.app.pids.slice(0, 3).join(", ")} +${props.app.pids.length - 3}` : props.app.pids.join(", ") || "—"}
          </div>
        </div>
      </div>

      <VolumeControl
        value={props.app.volume} muted={props.app.muted} scope="session"
        label={`${props.app.name} volume`} onVolume={props.onVolume} onMute={props.onMute}
      />
      <AudioMeter id={props.app.id} muted={props.app.muted} />

      <div class="flex items-center gap-2 text-[12px] text-fg-3">
        <span class="flex-none">Output</span>
        <Select
          class="min-w-0 flex-1 !h-7 text-[12px]" label={`Output device for ${props.app.name}`}
          disabled={!props.routingEnabled || props.busy || props.app.pids.length === 0}
          value={props.app.routed ? props.app.deviceId : ""}
          onChange={props.onRoute}
          options={[
            { value: "", label: "Windows default" },
            ...props.devices.filter((d) => d.state === "active").map((d) => ({ value: d.id, label: d.name })),
          ]}
        />
      </div>
    </div>
  );
}
