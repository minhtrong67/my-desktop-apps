import type { ButtonHTMLAttributes, ReactNode } from "react";
import { X } from "lucide-react";
import { useStore } from "../lib/store";

export function PageHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <header className="mb-5">
      <h1 className="text-[28px] font-semibold leading-tight">{title}</h1>
      {desc && <p className="mt-1 text-muted">{desc}</p>}
    </header>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h2 className="mb-2 text-sm font-semibold">{title}</h2>}
      <div className="overflow-hidden rounded-lg border border-stroke bg-surface shadow-card themed divide-y divide-stroke">
        {children}
      </div>
    </section>
  );
}

export function Row({
  icon,
  title,
  desc,
  children,
}: {
  icon?: ReactNode;
  title: ReactNode;
  desc?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-3">
      {icon && <span className="grid size-5 shrink-0 place-items-center text-muted">{icon}</span>}
      <div className="min-w-0 flex-1">
        <div className="font-medium">{title}</div>
        {desc && <div className="text-[13px] text-muted">{desc}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-10 rounded-full border transition-colors ${
        checked ? "border-accent bg-accent" : "border-muted bg-transparent"
      }`}
    >
      <span
        className={`absolute top-1/2 size-3 -translate-y-1/2 rounded-full transition-all duration-150 ${
          checked ? "left-[22px] bg-onaccent" : "left-1 bg-muted"
        }`}
      />
    </button>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "subtle" | "danger";
  icon?: ReactNode;
};

export function Btn({ variant = "subtle", icon, children, className = "", ...p }: BtnProps) {
  const v = {
    primary: "bg-accent text-onaccent hover:brightness-110 border-transparent",
    subtle: "bg-surface2 hover:bg-hover border-stroke",
    danger: "bg-transparent text-[#d13438] hover:bg-hover border-stroke",
  }[variant];
  return (
    <button
      {...p}
      className={`inline-flex h-8 items-center justify-center gap-2 rounded border px-3 text-[13px] font-medium transition active:scale-[0.98] disabled:opacity-50 ${v} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; icon?: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-md border border-stroke bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`inline-flex h-7 items-center gap-1.5 rounded-[3px] px-3 text-[13px] transition ${
            value === o.id ? "bg-accent text-onaccent" : "hover:bg-hover"
          }`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-44 accent-[var(--accent)]"
      />
      <span className="w-14 text-right text-[13px] tabular-nums text-muted">{label ?? value}</span>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-stroke bg-surface2 px-1.5 py-0.5 text-xs font-medium shadow-[0_1px_0_var(--stroke)]">
      {children}
    </kbd>
  );
}

export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useStore();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="pop-in w-[380px] max-w-[90vw] rounded-xl border border-stroke bg-surface2 p-6 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button aria-label={t("close")} onClick={onClose} className="grid size-8 place-items-center rounded-md hover:bg-hover">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
