import { tr } from "../lib/i18n";
import { RefreshCw, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "../lib/store";
import { refresh, scanStore } from "../lib/scanner";
import { cn } from "../lib/store";
import { IconButton } from "./ui";

export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-end justify-between gap-4 px-6 pb-3 pt-5 lg:px-8">
        <div className="min-w-0">
          <h1 className="truncate text-[28px] font-semibold leading-9">{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-[13px] text-fg2">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <RefreshButton />
        </div>
      </header>
      {children}
    </div>
  );
}

export function RefreshButton() {
  const { scanning } = useStore(scanStore);
  return (
    <IconButton tip={tr("Refresh (F5)")} tipPos="bottom" onClick={() => void refresh()} className="border border-stroke bg-card">
      <RefreshCw size={16} className={cn(scanning && "animate-spin")} />
    </IconButton>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full max-w-[320px] min-w-[180px] flex-1">
      <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
      <input
        data-search
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className="h-8 w-full rounded-[4px] border border-stroke-strong/70 bg-card pl-8 pr-8 text-[13px] outline-none transition-colors placeholder:text-fg3 hover:bg-card-hover focus:border-accent focus:bg-card-hover"
      />
      {value && (
        <button onClick={() => onChange("")} aria-label={tr("Clear search")} className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[4px] text-fg2 hover:bg-subtle-hover">
          <X size={14} />
        </button>
      )}
    </div>
  );
}
