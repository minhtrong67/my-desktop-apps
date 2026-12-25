import { Volume1, Volume2, VolumeX } from "@lucide/solid";
import { Button } from "../common/Button";
import { Slider } from "../common/Slider";
import { pct } from "../../utils/format";

interface Props {
  value: number | null;
  muted: boolean | null;
  label: string;
  /** What this slider controls, shown in the tooltip (session volume vs. device master volume). */
  scope: "session" | "device";
  disabled?: boolean;
  onVolume: (v: number) => void;
  onMute: (muted: boolean) => void;
}

export function VolumeControl(props: Props) {
  const v = () => props.value ?? 0;
  return (
    <div class="flex items-center gap-2">
      <Button
        variant="subtle" icon size="sm" disabled={props.disabled || props.muted === null}
        tip={props.muted ? "Unmute" : "Mute"} aria-pressed={props.muted ? "true" : "false"}
        onClick={() => props.onMute(!props.muted)}
      >
        {props.muted || v() === 0 ? <VolumeX size={16} /> : v() < 0.5 ? <Volume1 size={16} /> : <Volume2 size={16} />}
      </Button>
      <div class="min-w-0 flex-1" data-tip={props.scope === "session" ? "App volume" : "Device volume"}>
        <Slider value={v()} muted={props.muted ?? false} label={props.label} disabled={props.disabled || props.value === null} onInput={props.onVolume} />
      </div>
      <span class="w-10 flex-none text-right text-[12px] tabular-nums text-fg-2">{props.muted ? "Muted" : pct(props.value)}</span>
    </div>
  );
}
