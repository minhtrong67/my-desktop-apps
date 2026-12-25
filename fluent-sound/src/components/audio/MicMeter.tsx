import { onSettled } from "solid-js";
import { events } from "../../services/events";
import { formatDb } from "../../utils/format";

const MIN_DB = -60;
const pos = (db: number) => Math.max(0, Math.min(1, (db - MIN_DB) / -MIN_DB));

/** Live input meter. Subscribes to `mic://level` and writes straight to the DOM (no reactive churn). */
export function MicMeter(props: { active: boolean }) {
  let fill: HTMLDivElement | undefined;
  let hold: HTMLDivElement | undefined;
  let readout: HTMLSpanElement | undefined;
  let clip: HTMLDivElement | undefined;
  let holdDb = -90, holdAt = 0, clipUntil = 0;

  onSettled(() => {
    return events.micLevel((m) => {
      const now = performance.now();
      if (m.db >= holdDb || now - holdAt > 1200) { holdDb = m.db; holdAt = now; }
      if (m.clipped) clipUntil = now + 1500;
      if (fill) fill.style.clipPath = `inset(0 ${(1 - pos(m.db)) * 100}% 0 0)`;
      if (hold) hold.style.left = `${pos(holdDb) * 100}%`;
      if (readout) readout.textContent = formatDb(m.db);
      if (clip) clip.dataset.on = now < clipUntil ? "true" : "false";
    });
  });

  const zones = "linear-gradient(to right, var(--success) 0%, var(--success) 70%, var(--warning) 70%, var(--warning) 93.3%, var(--danger) 93.3%, var(--danger) 100%)";
  return (
    <div class="flex flex-col gap-1" aria-label="Microphone input level" role="meter" aria-valuemin={-60} aria-valuemax={0}>
      <div class="flex items-center gap-3">
        <div class="relative h-4 flex-1 overflow-hidden rounded" style={{ background: "var(--stroke)" }}>
          <div class="absolute inset-0 opacity-25" style={{ background: zones }} />
          <div ref={(el) => (fill = el)} class="absolute inset-0" style={{ background: zones, "clip-path": "inset(0 100% 0 0)", transition: "clip-path 60ms linear" }} />
          <div ref={(el) => (hold = el)} class="absolute top-0 h-full w-0.5" style={{ background: "var(--fg)", left: "0%" }} />
        </div>
        <div ref={(el) => (clip = el)} data-on="false" class="clip-led rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ background: "var(--stroke)", color: "var(--fg-3)" }}>CLIP</div>
        <span ref={(el) => (readout = el)} class="w-[84px] text-right font-mono text-[12px] tabular-nums">{props.active ? "−∞ dBFS" : "—"}</span>
      </div>
      <div class="flex justify-between px-0.5 text-[10px] text-fg-3"><span>−60</span><span>−48</span><span>−36</span><span>−24</span><span>−12</span><span>0 dBFS</span></div>
    </div>
  );
}
