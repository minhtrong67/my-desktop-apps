import type { LucideIcon } from '../../lib/icons';
import type { ReactNode } from 'react';
import { RotateCcw } from '../../lib/icons';
import { DEFAULTS, useSettings, type Settings } from '../../store/settings';
import { useT } from '../../lib/i18n';

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <input type="checkbox" role="switch" aria-label={label} className="sw" checked={checked} onChange={(e) => onChange(e.target.checked)} />;
}

interface SegOption<T extends string> { value: T; label: string; icon?: LucideIcon }
/** Segmented button group (single choice) with a sliding highlight. */
export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: { value: T; options: SegOption<T>[]; onChange: (v: T) => void; ariaLabel?: string }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="relative grid rounded-full bg-surface-container-highest p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute top-1 bottom-1 rounded-full bg-secondary-container transition-[left] duration-[var(--dur-spatial)] ease-fast" style={{ width: `calc((100% - 0.5rem) / ${options.length})`, left: `calc(0.25rem + ${idx} * (100% - 0.5rem) / ${options.length})` }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full px-4 font-medium whitespace-nowrap transition-colors duration-150 ${o.value === value ? 'text-on-secondary-container' : 'text-on-surface-variant hover:text-on-surface'}`}>
          {o.icon && <o.icon solid={o.value === value} className="size-[1.125rem]" />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function SettingRow({ icon: Icon, title, desc, children, stack }: { icon?: LucideIcon; title: string; desc?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div data-setting className={`flex gap-4 rounded-2xl bg-surface px-5 py-3.5 ${stack ? 'flex-col' : 'items-center justify-between'}`}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && <Icon className="size-6 flex-none text-on-surface-variant" />}
        <div className="min-w-0"><div>{title}</div>{desc && <div className="text-xs leading-4 text-on-surface-variant">{desc}</div>}</div>
      </div>
      <div className={stack ? '' : 'flex-none'}>{children}</div>
    </div>
  );
}
/** A titled group of settings. With `reset` (setting keys) a "Reset" button appears as soon as one of them differs from its default. */
export function SectionCard({ children, title, reset }: { children: ReactNode; title?: string; reset?: string[] }) {
  const t = useT(); const S = useSettings();
  const dirty = !!reset?.some((k) => JSON.stringify((S as unknown as Record<string, unknown>)[k]) !== JSON.stringify((DEFAULTS as unknown as Record<string, unknown>)[k]));
  return (
    <section className="mb-5" data-sec>
      {title && (
        <div className="mb-2 flex min-h-7 items-center justify-between px-1">
          <h3 className="text-sm font-medium tracking-wide text-primary">{title}</h3>
          {dirty && <button type="button" onClick={() => S.set(Object.fromEntries(reset!.map((k) => [k, (DEFAULTS as unknown as Record<string, unknown>)[k]])) as Partial<Settings>)}
            className="ripple flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-primary animate-[fade-in_.15s_linear]"><RotateCcw className="size-4" />{t('settings.reset')}</button>}
        </div>
      )}
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
}
