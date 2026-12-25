import { Bluetooth, Headphones, Headset, Mic, Speaker, Tv, Usb, Cable, Check, Star } from "@lucide/solid";
import { createMemo, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { AudioDevice } from "../../types";
import { DEVICE_KIND_LABEL, DEVICE_STATE_LABEL } from "../../utils/format";
import { Button } from "../common/Button";
import { AudioMeter } from "./AudioMeter";
import { VolumeControl } from "./VolumeControl";

export function DeviceIcon(props: { kind: AudioDevice["kind"]; size?: number }): JSX.Element {
  const icon = createMemo(() => {
    const s = props.size ?? 20;
    switch (props.kind) {
      case "headphones": return <Headphones size={s} />;
      case "headset": return <Headset size={s} />;
      case "hdmi": return <Tv size={s} />;
      case "usb": return <Usb size={s} />;
      case "bluetooth": return <Bluetooth size={s} />;
      case "microphone": return <Mic size={s} />;
      case "lineIn": case "spdif": return <Cable size={s} />;
      default: return <Speaker size={s} />;
    }
  });
  return <>{icon()}</>;
}

interface Props {
  device: AudioDevice;
  routedApps?: number;
  /** Matrix drop-zone state. */
  dropState?: "idle" | "ready" | "hover";
  detailed?: boolean;
  onVolume: (v: number) => void;
  onMute: (m: boolean) => void;
  onSetDefault: () => void;
  onSetDefaultComms?: () => void;
  extra?: JSX.Element;
}

export function DeviceCard(props: Props) {
  const online = () => props.device.state === "active";
  return (
    <div
      class={["card flex flex-col gap-2", { "drop-ready": props.dropState === "ready", "drop-hover": props.dropState === "hover", "opacity-60": !online() }]}
      data-device-id={props.device.id}
      style={{ padding: "var(--pad)" }}
    >
      <div class="flex items-center gap-3">
        <div class="grid h-9 w-9 flex-none place-items-center rounded-lg text-accent" style={{ background: "var(--accent-soft)" }}>
          <DeviceIcon kind={props.device.kind} />
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold" data-tip={props.device.name}>{props.device.name}</span>
            <Show when={props.device.isDefault}><span class="pill pill-accent"><Star size={10} />Default</span></Show>
            <Show when={props.device.isDefaultCommunications && !props.device.isDefault}><span class="pill">Default comms</span></Show>
          </div>
          <div class="flex items-center gap-2 overflow-hidden text-[12px] whitespace-nowrap text-fg-3">
            <span class="truncate">{DEVICE_KIND_LABEL[props.device.kind]}</span>
            <span class={["pill", { "pill-success": online(), "pill-danger": !online() }]}>{DEVICE_STATE_LABEL[props.device.state]}</span>
            <Show when={props.routedApps !== undefined}>
              <span>{props.routedApps} app{props.routedApps === 1 ? "" : "s"}</span>
            </Show>
          </div>
        </div>
      </div>

      <Show when={props.detailed}>
        <div class="truncate font-mono text-[11px] text-fg-3" title={props.device.id}>{props.device.id}</div>
      </Show>

      <Show when={online()} fallback={<div class="text-[12px] text-fg-3">Not connected.</div>}>
        <VolumeControl
          value={props.device.volume} muted={props.device.muted} scope="device"
          label={`${props.device.name} master volume`} onVolume={props.onVolume} onMute={props.onMute}
        />
        <Show when={props.device.flow === "render"}><AudioMeter id={props.device.id} muted={props.device.muted ?? false} /></Show>
        <div class="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={props.device.isDefault} onClick={props.onSetDefault}>
            <Check size={14} />{props.device.isDefault ? "Default device" : "Set default"}
          </Button>
          <Show when={props.detailed && props.onSetDefaultComms}>
            <Button size="sm" disabled={props.device.isDefaultCommunications} onClick={props.onSetDefaultComms}>
              {props.device.isDefaultCommunications ? "Communications default" : "Set for communications"}
            </Button>
          </Show>
          {props.extra}
        </div>
      </Show>
    </div>
  );
}
