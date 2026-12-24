import { useState, type ReactNode } from "react";

export function Menu({ label, items, onPick }: { label: ReactNode; items: string[][]; onPick: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="relative" onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={e => e.key === "Escape" && setOpen(false)}>
    <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>{label}</button>
    {open && <div className="absolute left-0 top-9 z-40 min-w-40 rounded-lg border border-(--line) bg-(--card) p-1 shadow-xl">
      {items.map(([v, n]) => <button key={v} className="btn w-full" onClick={() => { setOpen(false); onPick(v); }}>{n}</button>)}
    </div>}
  </div>;
}
export const Segmented = ({ value, items, onPick }: { value: string; items: [string, ReactNode][]; onPick: (v: string) => void }) =>
  <div className="flex gap-0.5 rounded-md border border-(--line) bg-(--hover) p-0.5">
    {items.map(([v, n]) => <button key={v} aria-pressed={v === value} className={`btn !h-7 ${v === value ? "bg-(--card) shadow-sm !text-(--accent)" : ""}`} onClick={() => onPick(v)}>{n}</button>)}
  </div>;
export const Toggle = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) =>
  <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`h-5 w-10 rounded-full border p-0.5 ${on ? "border-(--accent) bg-(--accent)" : "border-(--dim)"}`}>
    <span className={`block size-3.5 rounded-full transition-transform ${on ? "translate-x-5 bg-(--on)" : "bg-(--dim)"}`} />
  </button>;
