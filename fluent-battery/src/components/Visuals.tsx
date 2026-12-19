import { Show } from "solid-js";

export function Ring(props: { value: number | null; color: string; size?: number; label?: string; sub?: string }) {
  const S = props.size ?? 150, R = S / 2 - 10, C = 2 * Math.PI * R;
  return (
    <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} role="img" aria-label={props.label}>
      <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke="var(--stroke2)" stroke-width="10" />
      <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke={props.color} stroke-width="10" stroke-linecap="round"
        stroke-dasharray={`${C * ((props.value ?? 0) / 100)} ${C}`} transform={`rotate(-90 ${S / 2} ${S / 2})`} style={{ transition: "stroke-dasharray 1s cubic-bezier(.2,.8,.2,1), stroke .4s" }} />
      <text x="50%" y={props.sub ? "48%" : "54%"} text-anchor="middle" font-size={String(Math.round(S / 4.4))} font-weight="600" fill="var(--text)">{props.value == null ? "—" : `${Math.round(props.value)}%`}</text>
      <Show when={props.sub}><text x="50%" y="66%" text-anchor="middle" font-size="12" fill="var(--text2)">{props.sub}</text></Show>
    </svg>
  );
}

/** Horizontal battery with level fill, charging bolt and shimmer. */
export function BatteryGlyph(props: { level: number | null; charging: boolean }) {
  const lv = () => Math.max(0, Math.min(100, props.level ?? 0));
  const color = () => (props.charging ? "var(--ok)" : lv() <= 10 ? "var(--bad)" : lv() <= 20 ? "var(--warn)" : "var(--accent-text)");
  return (
    <svg viewBox="0 0 300 130" width="100%" style={{ "max-width": "300px" }} role="img" aria-label="battery level">
      <defs><clipPath id="bg-clip"><rect x="14" y="14" width="244" height="102" rx="18" /></clipPath></defs>
      <rect x="6" y="6" width="260" height="118" rx="26" fill="none" stroke="var(--text2)" stroke-width="5" />
      <rect x="272" y="42" width="16" height="46" rx="8" fill="var(--text2)" />
      <g clip-path="url(#bg-clip)">
        <rect x="14" y="14" width={244 * lv() / 100} height="102" rx="14" fill={color()} style={{ transition: "width 1s cubic-bezier(.2,.8,.2,1), fill .4s" }} />
        <Show when={props.charging}><rect class="shimmer" x="14" y="14" width="60" height="102" fill="#fff" opacity=".18" style={{ "transform-box": "fill-box" }} /></Show>
      </g>
      <Show when={props.charging}>
        <path class="bolt" style={{ "transform-origin": "136px 65px" }} d="M146 28 L108 70 H132 L124 102 L166 58 H142 Z" fill="#fff" stroke="rgba(0,0,0,.35)" stroke-width="3" stroke-linejoin="round" />
      </Show>
    </svg>
  );
}
