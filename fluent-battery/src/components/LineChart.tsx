import { createSignal, For, onSettled, Show } from "solid-js";

export interface Pt { x: number; y: number }
export interface Band { from: number; to: number }

export function LineChart(props: { data: Pt[]; min?: number; max?: number; refLine?: number; unit: string; color?: string; bands?: Band[]; empty: string; height?: number; format?: (y: number) => string }) {
  const [W, setW] = createSignal(720);
  const H = props.height ?? 230, L = 52, R = 16, T = 12, B = 28;
  let box!: HTMLDivElement;
  onSettled(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(box);
    return () => ro.disconnect();
  });
  const gid = "g" + Math.random().toString(36).slice(2);
  const [hover, setHover] = createSignal<number>();
  const color = () => props.color ?? "var(--accent-text)";
  const fy = (v: number) => (props.format ? props.format(v) : String(Math.round(v)));
  const x0 = () => Math.min(...props.data.map((d) => d.x)), x1 = () => Math.max(...props.data.map((d) => d.x));
  const ys = () => [...props.data.map((d) => d.y), ...(props.refLine != null ? [props.refLine] : [])];
  const pad = () => Math.max((Math.max(...ys()) - Math.min(...ys())) * 0.12, Math.abs(Math.max(...ys())) * 0.02, 1);
  const lo = () => props.min ?? Math.min(...ys()) - pad();
  const hi = () => props.max ?? Math.max(...ys()) + pad();
  const X = (x: number) => L + (x1() === x0() ? 0.5 : (x - x0()) / (x1() - x0())) * (W() - L - R);
  const Y = (y: number) => H - B - ((y - lo()) / (hi() - lo() || 1)) * (H - T - B);
  const line = () => props.data.map((d, i) => `${i ? "L" : "M"}${X(d.x).toFixed(1)},${Y(d.y).toFixed(1)}`).join("");
  const area = () => `${line()}L${X(x1()).toFixed(1)},${H - B}L${X(x0()).toFixed(1)},${H - B}Z`;
  const ticks = () => [0, 1, 2, 3].map((i) => lo() + ((hi() - lo()) * i) / 3);
  const span = () => x1() - x0();
  const xl = (x: number) => { const d = new Date(x * 1000); return span() < 172800 ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" }); };
  const move = (e: MouseEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W();
    let best = 0;
    props.data.forEach((d, i) => { if (Math.abs(X(d.x) - px) < Math.abs(X(props.data[best].x) - px)) best = i; });
    setHover(best);
  };
  return (
    <div ref={box}>
    <Show when={props.data.length > 0} fallback={<div class="empty">{props.empty}</div>}>
      <div style={{ position: "relative" }}>
        <svg width={W()} height={H} style={{ display: "block" }} onMouseMove={move} onMouseLeave={() => setHover(undefined)}>
          <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={color()} stop-opacity=".32" /><stop offset="1" stop-color={color()} stop-opacity="0" /></linearGradient></defs>
          <For each={ticks()}>{(v) => <g><line x1={L} x2={W() - R} y1={Y(v)} y2={Y(v)} stroke="var(--stroke)" /><text x={L - 8} y={Y(v) + 4} text-anchor="end" font-size="11" fill="var(--text3)">{fy(v)}</text></g>}</For>
          <For each={props.bands ?? []}>{(b) => <rect x={X(Math.max(b.from, x0()))} y={T} width={Math.max(2, X(Math.min(b.to, x1())) - X(Math.max(b.from, x0())))} height={H - T - B} fill="var(--ok)" opacity=".13" />}</For>
          <Show when={props.refLine != null}><line x1={L} x2={W() - R} y1={Y(props.refLine!)} y2={Y(props.refLine!)} stroke="var(--text3)" stroke-dasharray="5 5" /></Show>
          <Show when={props.data.length > 1}><path d={area()} fill={`url(#${gid})`} /><path d={line()} fill="none" stroke={color()} stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" style={{ "stroke-dasharray": 4000, "stroke-dashoffset": 4000, animation: "draw 1.2s cubic-bezier(.2,.8,.2,1) forwards" }} /></Show>
          <Show when={props.data.length === 1}><circle cx={X(props.data[0].x)} cy={Y(props.data[0].y)} r="5" fill={color()} /></Show>
          <text x={L} y={H - 8} font-size="11" fill="var(--text3)">{xl(x0())}</text><text x={W() - R} y={H - 8} text-anchor="end" font-size="11" fill="var(--text3)">{xl(x1())}</text>
          <Show when={hover() != null}>
            <line x1={X(props.data[hover()!].x)} x2={X(props.data[hover()!].x)} y1={T} y2={H - B} stroke="var(--text3)" stroke-dasharray="3 3" />
            <circle cx={X(props.data[hover()!].x)} cy={Y(props.data[hover()!].y)} r="5" fill={color()} stroke="var(--pop)" stroke-width="2" />
          </Show>
        </svg>
        <Show when={hover() != null}>
          <div class="tip" style={{ left: `${(X(props.data[hover()!].x) / W()) * 100}%`, top: `${(Y(props.data[hover()!].y) / H) * 100 - 3}%` }}>
            <b>{fy(props.data[hover()!].y)} {props.unit}</b> · {new Date(props.data[hover()!].x * 1000).toLocaleString()}
          </div>
        </Show>
      </div>
    </Show>
    </div>
  );
}
