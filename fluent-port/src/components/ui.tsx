import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/store";

type Variant = "standard" | "accent" | "subtle" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  standard: "bg-card border border-stroke-strong/70 hover:bg-card-hover",
  accent: "bg-accent text-on-accent border border-transparent hover:bg-accent-hover",
  subtle: "bg-transparent border border-transparent hover:bg-subtle-hover",
  danger: "bg-bad-bg text-bad border border-transparent hover:brightness-110",
};

export function Button({ variant = "standard", icon, children, className, ...p }: ButtonProps) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex h-8 items-center justify-center gap-2 rounded-[4px] px-3 text-[13px] transition-colors active:opacity-75 disabled:pointer-events-none disabled:opacity-40",
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tip?: string;
  tipPos?: "top" | "bottom" | "left" | "right";
  danger?: boolean;
}

export function IconButton({ tip, tipPos, danger, className, children, ...p }: IconButtonProps) {
  return (
    <button
      {...p}
      data-tip={tip}
      data-tip-pos={tipPos}
      aria-label={tip}
      className={cn(
        "grid size-8 place-items-center rounded-[4px] text-fg2 transition-colors hover:bg-subtle-hover hover:text-fg active:opacity-70 disabled:pointer-events-none disabled:opacity-30",
        danger && "hover:bg-bad-bg hover:text-bad",
        className,
      )}
    >
      {children}
    </button>
  );
}

type Tone = "neutral" | "ok" | "warn" | "bad" | "info";
const TONES: Record<Tone, string> = {
  neutral: "bg-subtle-hover text-fg2",
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
  info: "bg-info-bg text-accent",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-[12px] leading-none", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-10 shrink-0 rounded-full border transition-colors",
        checked ? "border-transparent bg-accent" : "border-stroke-strong bg-transparent hover:bg-subtle",
      )}
    >
      <span
        className={cn(
          "absolute top-1/2 size-3 -translate-y-1/2 rounded-full transition-all",
          checked ? "left-[22px] bg-on-accent" : "left-[4px] bg-fg2",
        )}
      />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex gap-0.5 rounded-[6px] bg-subtle p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-7 rounded-[4px] px-3 text-[13px] transition-colors",
            value === o.id ? "bg-seg shadow-[0_1px_2px_rgba(0,0,0,0.12)]" : "text-fg2 hover:bg-subtle-hover",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string | number>({
  value, options, onChange, width = 160, label,
}: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; width?: number; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.id === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!btn.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.("[data-select-list]")) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    const onResize = () => setOpen(false);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const toggle = () => {
    const r = btn.current!.getBoundingClientRect();
    const need = options.length * 32 + 10;
    const up = r.bottom + need > window.innerHeight && r.top > need;
    setPos({ top: up ? r.top - need - 4 : r.bottom + 4, left: Math.min(r.left, window.innerWidth - width - 8), up });
    setOpen((o) => !o);
  };

  return (
    <>
      <button
        ref={btn}
        onClick={toggle}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{ width }}
        className="inline-flex h-8 items-center justify-between gap-2 rounded-[4px] border border-stroke-strong/70 bg-card px-3 text-[13px] transition-colors hover:bg-card-hover"
      >
        <span className="truncate">{current?.label}</span>
        <ChevronDown size={14} className={cn("shrink-0 text-fg2 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          data-select-list
          role="listbox"
          style={{ top: pos.top, left: pos.left, width }}
          className="anim-pop fixed z-50 rounded-lg border border-stroke-strong bg-flyout p-1 shadow-flyout"
        >
          {options.map((o) => (
            <button
              key={String(o.id)}
              role="option"
              aria-selected={o.id === value}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-[4px] px-2 text-left text-[13px] hover:bg-subtle-hover",
                o.id === value && "bg-subtle",
              )}
            >
              <span className="w-4 shrink-0">{o.id === value && <Check size={14} className="text-accent" />}</span>
              <span className="truncate">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function Dialog({ title, children, actions, onClose }: { title: string; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="anim-fade fixed inset-0 z-50 grid place-items-center bg-black/35 p-6" onPointerDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onPointerDown={(e) => e.stopPropagation()}
        className="anim-pop w-[440px] max-w-full overflow-hidden rounded-lg border border-stroke-strong bg-flyout shadow-flyout"
      >
        <div className="px-6 pb-5 pt-6">
          <h2 className="text-[20px] font-semibold leading-7">{title}</h2>
          <div className="selectable mt-3 text-[14px] text-fg2">{children}</div>
        </div>
        <div className="flex justify-end gap-2 border-t border-stroke bg-subtle px-6 py-4">{actions}</div>
      </div>
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border border-stroke bg-card", className)}>{children}</div>;
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="anim-fade grid h-full place-items-center p-8">
      <div className="flex max-w-sm flex-col items-center gap-2 text-center">
        <div className="mb-1 grid size-12 place-items-center rounded-full bg-subtle-hover text-fg2">{icon}</div>
        <div className="text-[15px] font-semibold">{title}</div>
        {text && <div className="text-[13px] text-fg2">{text}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
