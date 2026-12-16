import { useEffect, useState } from 'react';
import { Minus, Plus } from '../../lib/icons';

/** Number input with - / + buttons and the unit next to it. Typing is free; the value is checked (and clamped) on Enter or when you leave the field. */
export function NumberField({ value, min, max, step = 1, unit = 'px', label, onChange }: { value: number; min: number; max: number; step?: number; unit?: string; label: string; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 2) / 2));
  const commit = (raw: string) => { const n = parseFloat(raw.replace(',', '.')); const v = Number.isFinite(n) ? clamp(n) : value; setDraft(String(v)); if (v !== value) onChange(v); };
  const bump = (d: number) => { const v = clamp(value + d * step); setDraft(String(v)); if (v !== value) onChange(v); };
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1.5">
      <button type="button" className="ibtn sm" aria-label="-" disabled={value <= min} onClick={() => bump(-1)}><Minus className="size-4" /></button>
      <input aria-label={label} inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { commit(draft); (e.target as HTMLInputElement).blur(); } else if (e.key === 'ArrowUp') { e.preventDefault(); bump(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1); } }}
        className="field !h-9 w-16 text-center tabular-nums" />
      <span className="w-6 text-xs text-on-surface-variant">{unit}</span>
      <button type="button" className="ibtn sm" aria-label="+" disabled={value >= max} onClick={() => bump(1)}><Plus className="size-4" /></button>
    </div>
  );
}
