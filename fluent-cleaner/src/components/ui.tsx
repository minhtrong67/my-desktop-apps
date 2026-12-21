import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useApp } from "../lib/app";
import { PageActive } from "../lib/page";
import { useT } from "../lib/settings";
import { fmtDuration } from "../lib/format";
import { ArrowDown, ArrowUp, Check, ChevronDown, Minus } from "./icons";

// ---------- tabs / segmented ----------

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} className={`tab ${o.value === value ? "on" : ""}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- simple controls ----------

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button className={`sw ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Checkbox({ checked, mixed, disabled, onChange }: { checked: boolean; mixed?: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      className={`cb ${mixed ? "mixed" : checked ? "on" : ""}`}
      role="checkbox"
      aria-checked={mixed ? "mixed" : checked}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(mixed ? true : !checked);
      }}
    >
      {mixed ? <Minus /> : checked ? <Check /> : null}
    </button>
  );
}

export function NumberBox({ value, onChange, min = 0, max = 99999, step = 1, width }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; width?: number }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="nb">
      <button aria-label="−" onClick={() => onChange(clamp(+(value - step).toFixed(2)))}>
        −
      </button>
      <input
        style={width ? { width } : undefined}
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) onChange(clamp(v));
        }}
      />
      <button aria-label="+" onClick={() => onChange(clamp(+(value + step).toFixed(2)))}>
        +
      </button>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, width, icon, inputRef }: { value: string; onChange: (v: string) => void; placeholder: string; width?: number | string; icon: ReactNode; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <div className="search" style={{ width }}>
      {icon}
      <input ref={inputRef} className="input" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

// ---------- popover / select / menu ----------

function usePopover() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; minWidth: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const r = trigger.current.getBoundingClientRect();
    const h = pop.current?.offsetHeight ?? 200;
    const w = pop.current?.offsetWidth ?? r.width;
    const below = window.innerHeight - r.bottom;
    const top = below < h + 12 && r.top > below ? Math.max(8, r.top - h - 4) : r.bottom + 4;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(w, r.width) - 8));
    setPos({ left, top, minWidth: r.width });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const n = e.target as Node;
      if (!trigger.current?.contains(n) && !pop.current?.contains(n)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const close = () => setOpen(false);
    window.addEventListener("mousedown", down);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("mousedown", down);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const node = (children: ReactNode) =>
    open
      ? createPortal(
          <div ref={pop} className="pop fade-in" style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, minWidth: pos?.minWidth, visibility: pos ? "visible" : "hidden" }}>
            {children}
          </div>,
          document.body,
        )
      : null;
  return { open, setOpen, trigger, node };
}

export function Select<T extends string | number>({ value, options, onChange, width, disabled }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; width?: number; disabled?: boolean }) {
  const p = usePopover();
  const cur = options.find((o) => o.value === value);
  return (
    <>
      <button ref={p.trigger} className="select" style={{ width }} disabled={disabled} onClick={() => p.setOpen(!p.open)}>
        <span className="ell">{cur?.label ?? ""}</span>
        <ChevronDown />
      </button>
      {p.node(
        options.map((o) => (
          <button
            key={String(o.value)}
            className={`mi ${o.value === value ? "on" : ""}`}
            onClick={() => {
              onChange(o.value);
              p.setOpen(false);
            }}
          >
            {o.label}
          </button>
        )),
      )}
    </>
  );
}

export function Menu({ label, icon, children, primary }: { label: string; icon?: ReactNode; primary?: boolean; children: (close: () => void) => ReactNode }) {
  const p = usePopover();
  return (
    <>
      <button ref={p.trigger} className={`btn ${primary ? "btn-primary" : ""}`} onClick={() => p.setOpen(!p.open)}>
        {icon}
        {label}
        <ChevronDown style={{ width: 11, height: 11 }} />
      </button>
      {p.node(children(() => p.setOpen(false)))}
    </>
  );
}

export const MenuItem = ({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) => (
  <button className={`mi ${danger ? "danger" : ""}`} onClick={onClick}>
    {children}
  </button>
);

// ---------- progress / small widgets ----------

export function Progress({ value }: { value?: number | null }) {
  return value == null ? (
    <div className="progress indet">
      <i />
    </div>
  ) : (
    <div className="progress">
      <i style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="bar" style={color ? ({ "--c": color } as CSSProperties) : undefined}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export const Spinner = ({ big }: { big?: boolean }) => <span className={`spinner ${big ? "big" : ""}`} />;

export function Ring({ value, size = 64, stroke = 7, color, children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? "currentColor"} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} style={{ transition: "stroke-dasharray 0.4s" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>{children}</div>
    </div>
  );
}

export function Tile({ icon, color, size, soft }: { icon: ReactNode; color?: string; size?: "sm"; soft?: boolean }) {
  return (
    <span className={`tile ${size ?? ""} ${soft ? "soft" : ""}`} style={color ? ({ "--c": color } as CSSProperties) : undefined}>
      {icon}
    </span>
  );
}

export function Badge({ kind, children }: { kind?: "ok" | "warn" | "danger" | "accent"; children: ReactNode }) {
  return <span className={`badge ${kind ?? ""}`}>{children}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <span className="muted">{label}</span>
      <b className="num">{value}</b>
      {sub && <span className="faint">{sub}</span>}
    </div>
  );
}

export function Empty({ icon, title, text, color, children }: { icon?: ReactNode; title: string; text?: string; color?: string; children?: ReactNode }) {
  return (
    <div className="empty fade-in">
      {icon && <Tile icon={icon} color={color} soft />}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {sub && <div className="sub ell">{sub}</div>}
      </div>
      <div className="row-wrap">{children}</div>
    </div>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="row">
        <h2 className="grow">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ---------- dialog / confirm / tooltip / toasts ----------

export function Dialog({ title, children, actions, onClose }: { title: string; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal>
        <h2>{title}</h2>
        <div className="stack sel" style={{ gap: 8 }}>
          {children}
        </div>
        <div className="actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmOpts {
  title: string;
  body: ReactNode;
  confirm: string;
  danger?: boolean;
}

export function useConfirm(): [(o: ConfirmOpts) => Promise<boolean>, ReactNode] {
  const t = useT();
  const [state, setState] = useState<{ o: ConfirmOpts; res: (v: boolean) => void } | null>(null);
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((res) => setState({ o, res })), []);
  const done = (v: boolean) => {
    state?.res(v);
    setState(null);
  };
  const node = state ? (
    <Dialog
      title={state.o.title}
      onClose={() => done(false)}
      actions={
        <>
          <button className={`btn ${state.o.danger ? "btn-danger" : "btn-primary"}`} onClick={() => done(true)}>
            {state.o.confirm}
          </button>
          <button className="btn" onClick={() => done(false)}>
            {t("Cancel")}
          </button>
        </>
      }
    >
      {state.o.body}
    </Dialog>
  ) : null;
  return [ask, node];
}

export function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; node: ReactNode } | null>(null);
  const show = (e: { clientX: number; clientY: number }, node: ReactNode) =>
    setTip({ x: Math.min(e.clientX + 14, window.innerWidth - 360), y: Math.min(e.clientY + 14, window.innerHeight - 90), node });
  const hide = () => setTip(null);
  const el = tip
    ? createPortal(
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          {tip.node}
        </div>,
        document.body,
      )
    : null;
  return { show, hide, el };
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts">
      {toasts.map((x) => (
        <div key={x.id} className={`toast ${x.kind}`}>
          <i />
          <span>{x.text}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- data list: fixed header, scrolling body, optional virtual rows ----------

export interface Col<T> {
  key: string;
  label?: ReactNode;
  width: string;
  right?: boolean;
  sort?: string;
  render: (row: T, index: number) => ReactNode;
}

export function DataList<T>({
  cols,
  rows,
  rowKey,
  sort,
  onSort,
  rowHeight = 44,
  virtual,
  selected,
  expanded,
  onRowDoubleClick,
  empty,
  fill = true,
  maxHeight,
}: {
  cols: Col<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  sort?: { key: string; desc: boolean };
  onSort?: (key: string) => void;
  rowHeight?: number;
  virtual?: boolean;
  selected?: (r: T) => boolean;
  expanded?: (r: T) => ReactNode | null;
  onRowDoubleClick?: (r: T) => void;
  empty?: ReactNode;
  fill?: boolean;
  maxHeight?: number;
}) {
  const body = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, h: 600 });
  const raf = useRef(0);

  useEffect(() => {
    const el = body.current;
    if (!el || !virtual) return;
    const measure = () => setView({ top: el.scrollTop, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [virtual]);

  const onScroll = () => {
    if (!virtual) return;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => body.current && setView({ top: body.current.scrollTop, h: body.current.clientHeight }));
  };

  const style = { "--cols": cols.map((c) => c.width).join(" "), "--rh": `${rowHeight}px` } as CSSProperties;
  let from = 0;
  let to = rows.length;
  if (virtual) {
    from = Math.max(0, Math.floor(view.top / rowHeight) - 6);
    to = Math.min(rows.length, Math.ceil((view.top + view.h) / rowHeight) + 6);
  }
  const slice = virtual ? rows.slice(from, to) : rows;

  const cell = (c: Col<T>, r: T, i: number) => (
    <div key={c.key} className={`dl-cell ${c.right ? "r" : ""}`}>
      {c.render(r, i)}
    </div>
  );

  return (
    <div className={`card dl ${fill ? "fill" : ""}`} style={{ ...style, maxHeight }}>
      <div className="dl-head">
        {cols.map((c) => {
          const active = sort && c.sort && sort.key === c.sort;
          return (
            <div
              key={c.key}
              className={`h ${c.sort ? "sortable" : ""} ${active ? "on" : ""}`}
              style={{ justifyContent: c.right ? "flex-end" : undefined }}
              onClick={() => c.sort && onSort?.(c.sort)}
            >
              {c.label}
              {active && (sort!.desc ? <ArrowDown style={{ width: 12, height: 12 }} /> : <ArrowUp style={{ width: 12, height: 12 }} />)}
            </div>
          );
        })}
      </div>
      <div className="dl-body" ref={body} onScroll={onScroll}>
        {rows.length === 0 && <div className="dl-empty">{empty}</div>}
        {virtual && rows.length > 0 && <div style={{ height: from * rowHeight }} />}
        {slice.map((r, k) => {
          const i = from + k;
          const extra = expanded?.(r);
          return (
            <Fragment key={rowKey(r)}>
              <div className={`dl-row ${selected?.(r) ? "on" : ""}`} style={virtual ? { height: rowHeight } : undefined} onDoubleClick={() => onRowDoubleClick?.(r)}>
                {cols.map((c) => cell(c, r, i))}
              </div>
              {extra && <div className="dl-extra">{extra}</div>}
            </Fragment>
          );
        })}
        {virtual && rows.length > 0 && <div style={{ height: (rows.length - to) * rowHeight }} />}
      </div>
    </div>
  );
}

// ---------- settings rows ----------

export function SettingRow({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="set-row">
      <div className="t">
        <div>{title}</div>
        {desc && <div className="d ell">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

// ---------- progress with percent and time left ----------

/** Elapsed time, percent and an estimate of the time left. `fraction` is 0..1, or null when unknown. */
export function useTaskEta(active: boolean, fraction: number | null) {
  const start = useRef(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    start.current = Date.now();
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  const elapsed = active && start.current ? Math.max(0, (now - start.current) / 1000) : 0;
  const f = fraction == null ? null : Math.min(0.99, Math.max(0, fraction));
  const left = f != null && f > 0.03 && elapsed > 2 ? (elapsed * (1 - f)) / f : null;
  return { elapsed, percent: f == null ? null : f * 100, left };
}

export const fmtLeft = (s: number) => (s < 60 ? `${Math.max(5, Math.round(s / 5) * 5)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

export function ProgressInfo({ eta, hint }: { eta: { elapsed: number; percent: number | null; left: number | null }; hint?: string }) {
  const t = useT();
  return (
    <div className="stack" style={{ gap: 6 }}>
      <Progress value={eta.percent} />
      <div className="row faint num">
        <span className="grow">{eta.percent != null ? t("{n}% done", { n: Math.round(eta.percent) }) : `${t("Elapsed")} ${fmtDuration(eta.elapsed * 1000)}`}</span>
        <span>{eta.percent == null ? "" : eta.left != null ? t("About {t} left", { t: fmtLeft(eta.left) }) : t("Estimating…")}</span>
      </div>
      {hint && <div className="faint ell">{hint}</div>}
    </div>
  );
}

/** Centered card shown while a page is loading or scanning. */
export function ScanCard({ title, text, eta, hint, onStop }: { title: string; text?: string; eta: { elapsed: number; percent: number | null; left: number | null }; hint?: string; onStop?: () => void }) {
  const t = useT();
  return (
    <div className="card pad stack fade-in" style={{ margin: "auto", width: "min(520px, 100%)", gap: 16, padding: 24 }}>
      <div className="row" style={{ gap: 14 }}>
        <Spinner big />
        <div className="grow" style={{ minWidth: 0 }}>
          <h2>{title}</h2>
          {text && <div className="muted ell">{text}</div>}
        </div>
      </div>
      <ProgressInfo eta={eta} hint={hint} />
      {onStop && (
        <div>
          <button className="btn" onClick={onStop}>
            {t("Stop")}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- loading ----------

/** Centered loading circle. */
export function Loading({ fill = false }: { fill?: boolean }) {
  return (
    <div className={"loading fade-in" + (fill ? " fill" : "")} aria-busy="true" role="status">
      <span className="spinner big" />
    </div>
  );
}

export function SkeletonList(_: { rows?: number; icon?: boolean }) {
  return <Loading />;
}

export function Skeleton(_: { w?: number | string; h?: number | string; r?: number; style?: CSSProperties }) {
  return <Loading />;
}

export function PageSkeleton() {
  return <Loading fill />;
}

/** Keeps every visited view mounted so its data and scroll position survive switching away. */
export function KeepAlive({ active, views }: { active: string; views: Record<string, () => ReactNode> }) {
  const parent = useContext(PageActive);
  const [seen, setSeen] = useState<string[]>([active]);
  if (!seen.includes(active)) setSeen([...seen, active]);
  return (
    <>
      {seen.map((k) => (
        <div key={k} className="ka" hidden={k !== active}>
          <PageActive.Provider value={parent && k === active}>{views[k]?.()}</PageActive.Provider>
        </div>
      ))}
    </>
  );
}
