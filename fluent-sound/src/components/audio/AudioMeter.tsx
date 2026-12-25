import { onSettled } from "solid-js";
import { peakBus } from "../../utils/peakBus";

/** Thin level bar. Updated by direct DOM writes from the peak bus — no reactive work per frame. */
export function AudioMeter(props: { id: string; class?: string; muted?: boolean }) {
  let bar: HTMLElement | undefined;
  onSettled(() => {
    // sqrt gives a perceptual curve so quiet audio is still visible.
    let level = 0;
    return peakBus.subscribe(props.id, (p) => {
      // Fast attack, smooth release — reads as a steady needle instead of flicker.
      level = p > level ? p : level * 0.82 + p * 0.18;
      if (level < 0.002) level = 0;
      if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.sqrt(level))})`;
    });
  });
  return (
    <div class={["meter", props.class]} role="presentation" style={{ opacity: props.muted ? 0.35 : 1 }}>
      <i ref={(el) => (bar = el)} />
    </div>
  );
}
