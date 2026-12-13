/** M3E wavy progress indicator: determinate when `value` is given, otherwise indeterminate. */
export function ProgressBar({ value, className = '' }: { value?: number; className?: string }) {
  const pct = value === undefined ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className={`f-bar ${value === undefined ? 'indet' : ''} ${className}`} role="progressbar" aria-valuenow={value === undefined ? undefined : Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      {value !== undefined && <i style={{ width: pct + '%' }} />}
    </div>
  );
}

/* M3E loading indicator: one filled shape that rotates while it morphs between Material's expressive shapes (circle, soft burst, cookie,
   pentagon, sunny ...). Every shape is a closed 60-point outline with the same number of points, so the browser can interpolate them. */
const N = 60;
const shape = (lobes: number, amp: number, phase = 0) => {
  const pts: string[] = [];
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N; const r = 20 * (1 + amp * Math.cos(lobes * t + phase));
    pts.push(`${i ? 'L' : 'M'}${(24 + r * Math.cos(t)).toFixed(2)} ${(24 + r * Math.sin(t)).toFixed(2)}`);
  }
  return pts.join('') + 'Z';
};
const SHAPES = [shape(0, 0), shape(8, 0.09), shape(9, 0.07), shape(5, 0.13), shape(12, 0.07), shape(6, 0.1), shape(0, 0)];
const VALUES = SHAPES.join(';');
/** Material 3 Expressive loading indicator (indeterminate). */
export const Loader = ({ small }: { small?: boolean }) => (
  <svg className={`f-ring ${small ? 'sm' : ''}`} viewBox="0 0 48 48" role="status" aria-label="Loading">
    <path fill="currentColor" d={SHAPES[0]}>
      <animate attributeName="d" dur="3.6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.17;.33;.5;.67;.83;1" keySplines="0.2 0 0 1;0.2 0 0 1;0.2 0 0 1;0.2 0 0 1;0.2 0 0 1;0.2 0 0 1" values={VALUES} />
    </path>
  </svg>
);
