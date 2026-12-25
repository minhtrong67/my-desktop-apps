import { createMemo, createSignal } from "solid-js";
import { clamp } from "../../utils/format";

interface Props {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  disabled?: boolean;
  muted?: boolean;
  /** Mouse wheel step (defaults to 2% of the range). */
  wheelStep?: number;
  vertical?: boolean;
  onInput: (value: number) => void;
  onCommit?: (value: number) => void;
}

/** Fluent slider. While dragging it shows the local value; otherwise the confirmed prop value. */
export function Slider(props: Props) {
  const [drag, setDrag] = createSignal<number | null>(null);
  const min = () => props.min ?? 0;
  const max = () => props.max ?? 1;
  const shown = createMemo(() => drag() ?? props.value);
  const pctOf = (v: number) => ((clamp(v, min(), max()) - min()) / (max() - min())) * 100;
  const fill = createMemo(() => `${pctOf(shown())}%`);
  const lo = createMemo(() => `${Math.min(pctOf(shown()), pctOf(0))}%`);
  const hi = createMemo(() => `${Math.max(pctOf(shown()), pctOf(0))}%`);

  const wheel = (e: WheelEvent) => {
    if (props.disabled) return;
    e.preventDefault();
    const step = props.wheelStep ?? (max() - min()) * 0.02;
    const next = clamp(shown() + (e.deltaY < 0 ? step : -step), min(), max());
    props.onInput(next);
    props.onCommit?.(next);
  };

  return (
    <input
      type="range"
      class={props.vertical ? "slider-v" : ["slider", { muted: props.muted }]}
      style={props.vertical ? { "--lo": lo(), "--hi": hi() } : { "--fill": fill() }}
      min={min()}
      max={max()}
      step={props.step ?? 0.01}
      value={shown()}
      disabled={props.disabled}
      aria-label={props.label}
      onInput={(e) => {
        const v = e.currentTarget.valueAsNumber;
        setDrag(v);
        props.onInput(v);
      }}
      onChange={(e) => {
        props.onCommit?.(e.currentTarget.valueAsNumber);
        setDrag(null);
      }}
      onPointerUp={() => setDrag(null)}
      onWheel={wheel}
    />
  );
}
