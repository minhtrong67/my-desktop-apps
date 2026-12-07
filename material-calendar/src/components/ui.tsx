import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, Info, X, XCircle } from 'lucide-react';
import { dismiss, pauseToast, resumeToast, useStore } from '../lib/store';
import { t } from '../lib/core';

export const Tip = ({ text, side, children }: { text: string; side?: 'r'; children: ReactNode }) => (
  <span className={`tip relative inline-flex ${side || ''}`}>{children}<span role="tooltip" className="tipbox">{text}</span></span>
);

export const Spinner = ({ className = 'size-4' }: { className?: string }) => (
  <svg viewBox="0 0 50 50" className={`${className} animate-[spin_1.4s_linear_infinite]`} aria-hidden><circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" style={{ animation: 'dash 1.4s ease-in-out infinite' }} /></svg>
);

const V = { filled: 'bg-primary text-onp shadow-sm', tonal: 'bg-sc text-onsc', plain: 'bg-cont text-on', danger: 'bg-errc text-onerr' };
export function Btn({ v = 'plain', icon, busy, children, className = '', ...r }: { v?: keyof typeof V; icon?: ReactNode; busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...r} disabled={busy || r.disabled} className={`btn ${V[v]} ${className}`}>{busy ? <Spinner /> : icon}{children}</button>;
}
export function IconBtn({ tip, side, children, className = '', ...r }: { tip: string; side?: 'r' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Tip text={tip} side={side}><button {...r} aria-label={tip} className={`size-11 grid place-items-center rounded-full hover:rounded-2xl hover:bg-cont morph press ${className}`}>{children}</button></Tip>;
}

export function Select({ value, options, onChange, label }: { value: string; options: [string, string][]; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false), [hi, setHi] = useState(0), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const pick = (v: string) => { onChange(v); setOpen(false); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); const d = e.key === 'ArrowDown' ? 1 : -1;
      if (!open) { setHi(Math.max(0, options.findIndex((o) => o[0] === value))); setOpen(true); } else setHi((i) => (i + d + options.length) % options.length);
    } else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); pick(options[hi][0]); }
  };
  return (
    <div ref={ref} className="relative" onKeyDown={key}>
      <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => { setHi(Math.max(0, options.findIndex((o) => o[0] === value))); setOpen(!open); }}
        className={`w-full h-12 px-4 bg-cont flex items-center justify-between gap-2 morph ${open ? 'rounded-xl ring-2 ring-primary' : 'rounded-2xl'}`}>
        <span className="truncate">{options.find((o) => o[0] === value)?.[1]}</span><ChevronDown className={`size-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <ul role="listbox" className="drop absolute z-50 mt-1 w-full max-h-56 overflow-auto rounded-2xl bg-high shadow-xl ring-1 ring-ov p-1">
        {options.map(([v, l], i) => <li key={v} role="option" aria-selected={v === value}><button type="button" tabIndex={-1} onMouseEnter={() => setHi(i)} onClick={() => pick(v)}
          className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between ${v === value ? 'bg-sc text-onsc font-semibold' : i === hi ? 'bg-cont' : ''}`}>{l}{v === value && <Check className="size-4" />}</button></li>)}
      </ul>}
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string }) {
  return <div role="radiogroup" aria-label={label} className="flex gap-1 p-1 rounded-full bg-cont">{options.map(([v, l]) => (
    <button key={String(v)} role="radio" aria-checked={v === value} onClick={() => onChange(v)}
      className={`flex-1 min-w-0 h-9 px-3 inline-flex items-center justify-center gap-1.5 text-sm font-medium whitespace-nowrap morph press ${v === value ? 'bg-primary text-onp rounded-full' : 'rounded-xl hover:rounded-full hover:bg-high'}`}>{l}</button>))}</div>;
}

export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`group relative w-[52px] h-8 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-primary' : 'bg-high border-2 border-outline'}`}>
    <span className={`absolute left-1 top-1/2 -mt-3 size-6 rounded-full grid place-items-center transition-transform duration-300 [transition-timing-function:var(--spring)] group-active:scale-[1.17] ${on ? 'translate-x-5 bg-onp text-primary' : 'scale-[.667] bg-outline text-transparent'}`}>
      <Check className={`size-3.5 transition-opacity ${on ? 'opacity-100' : 'opacity-0'}`} strokeWidth={3} /></span></button>
);

/** Dialog / side sheet with enter + exit animation. `children` receives an animated `close`. */
export function Modal({ side, label, onClose, children }: { side?: boolean; label: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const [out, setOut] = useState(false), closing = useRef(false), prev = useRef<Element | null>(document.activeElement);
  const close = useCallback(() => { if (closing.current) return; closing.current = true; setOut(true); window.setTimeout(onClose, 190); }, [onClose]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); };
    addEventListener('keydown', h); const p = prev.current as HTMLElement | null;
    return () => { removeEventListener('keydown', h); p?.focus?.(); };
  }, [close]);
  return <div onMouseDown={(e) => e.target === e.currentTarget && close()} className={`scrim ${out ? 'out' : ''} fixed inset-0 z-40 bg-black/40 flex ${side ? 'justify-end' : 'items-center justify-center p-4'}`}>
    <div role="dialog" aria-modal="true" aria-label={label} className={`${side ? 'sheet h-full w-[min(440px,100%)] rounded-l-[32px]' : 'dlg w-[min(640px,100%)] max-h-full rounded-[32px]'} bg-high shadow-2xl flex flex-col overflow-hidden`}>{children(close)}</div></div>;
}

const TC = {
  info: ['bg-inv text-invon', Info], success: ['bg-inv text-invon', CheckCircle2],
  warning: ['bg-[#ffecc2] text-[#4a3300] dark:bg-[#4a3a10] dark:text-[#ffe4a0]', AlertTriangle], error: ['bg-errc text-onerr', XCircle],
} as const;
export function Toasts() {
  const { toasts } = useStore();
  return <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center w-max max-w-[min(440px,calc(100vw-32px))]">{toasts.map((x) => { const [c, Ic] = TC[x.type]; return (
    <div key={x.id} onMouseEnter={() => pauseToast(x.id)} onMouseLeave={() => resumeToast(x.id)} className={`toast ${x.out ? 'out' : ''} pointer-events-auto flex items-center gap-3 pl-4 pr-2 min-h-12 py-1.5 rounded-2xl shadow-xl ${c}`}>
      <Ic className="size-5 shrink-0" /><span className="font-medium text-sm line-clamp-2 break-words">{x.msg}</span>
      {x.act && <button onClick={() => { x.act!.fn(); dismiss(x.id); }} className="px-3 h-9 rounded-full font-bold text-sm whitespace-nowrap text-[var(--toast-act,inherit)] hover:bg-white/15 dark:hover:bg-black/10 morph">{x.act.label}</button>}
      {!x.act && <button aria-label={t('close')} onClick={() => dismiss(x.id)} className="size-8 shrink-0 grid place-items-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"><X className="size-4" /></button>}
    </div>); })}</div>;
}
