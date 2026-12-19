export function Ring(props: { value: number | null; color: string; label: string }) {
  const R = 54, C = 2 * Math.PI * R;
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={props.label}>
      <circle cx="70" cy="70" r={R} fill="none" stroke="var(--stroke)" stroke-width="12" />
      <circle cx="70" cy="70" r={R} fill="none" stroke={props.color} stroke-width="12" stroke-linecap="round"
        stroke-dasharray={`${C * ((props.value ?? 0) / 100)} ${C}`} transform="rotate(-90 70 70)" style={{ transition: "stroke-dasharray .6s" }} />
      <text x="70" y="78" text-anchor="middle" font-size="26" font-weight="600" fill="var(--text)">{props.value == null ? "—" : `${props.value}%`}</text>
    </svg>
  );
}
