import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "../lib/app";
import { ChevronDown } from "./icons";

export function Seg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button className={`switch ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
  );
}

export function Progress({ value }: { value?: number | null }) {
  if (value == null) {
    return (
      <div className="progress indet">
        <i />
      </div>
    );
  }
  return (
    <div className="progress">
      <i style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="bar">
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" />;
}

export function Empty({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row-wrap">{children}</div>
    </div>
  );
}

export function Dialog({
  title,
  children,
  actions,
  onClose,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal>
        <h2>{title}</h2>
        <div className="stack sel" style={{ gap: 8 }}>
          {children}
        </div>
        <div className="actions">{actions}</div>
      </div>
    </div>
  );
}

export function Menu({ label, children, icon }: { label: string; icon?: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, [open]);
  return (
    <div style={{ position: "relative" }} ref={ref}>
      <button className="btn" onClick={() => setOpen(!open)}>
        {icon}
        {label}
        <ChevronDown style={{ width: 12, height: 12 }} />
      </button>
      {open && <div className="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Confirmation helper: `const [ask, node] = useConfirm(); await ask({...})`. */
export interface ConfirmOpts {
  title: string;
  body: ReactNode;
  confirm: string;
  danger?: boolean;
}
export function useConfirm(): [(o: ConfirmOpts) => Promise<boolean>, ReactNode] {
  const [state, setState] = useState<{ o: ConfirmOpts; res: (v: boolean) => void } | null>(null);
  const ask = (o: ConfirmOpts) => new Promise<boolean>((res) => setState({ o, res }));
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
          <button className="btn" onClick={() => done(false)}>
            Cancel
          </button>
          <button className={`btn ${state.o.danger ? "btn-danger" : "btn-accent"}`} onClick={() => done(true)}>
            {state.o.confirm}
          </button>
        </>
      }
    >
      {state.o.body}
    </Dialog>
  ) : null;
  return [ask, node];
}

/** Hover tooltip following the pointer. */
export function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; node: ReactNode } | null>(null);
  const show = (e: { clientX: number; clientY: number }, node: ReactNode) =>
    setTip({ x: Math.min(e.clientX + 14, window.innerWidth - 360), y: Math.min(e.clientY + 14, window.innerHeight - 90), node });
  const hide = () => setTip(null);
  const el = tip ? (
    <div className="tip" style={{ left: tip.x, top: tip.y }}>
      {tip.node}
    </div>
  ) : null;
  return { show, hide, el };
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

export function StatusBadge({ kind, children }: { kind?: "ok" | "warn" | "danger"; children: ReactNode }) {
  return <span className={`badge ${kind ?? ""}`}>{children}</span>;
}
