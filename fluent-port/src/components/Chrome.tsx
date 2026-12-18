import { CircleCheck, CircleX, Eye, Info, LayoutDashboard, ListTree, Lock, Network, PanelLeft, Settings, ShieldAlert, ShieldCheck, TriangleAlert, X, CodeXml, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { dismissToast, navStore, navigate, relaunchAsAdmin, toastStore, useListening, type Page } from "../lib/app";
import { fmtInterval, fmtTime } from "../lib/format";
import { envStore, tickStore } from "../lib/scanner";
import { settingsStore, updateSettings } from "../lib/settings";
import { cn, useStore } from "../lib/store";
import { isExposed } from "../lib/rows";
import { Button } from "./ui";

const NAV: { id: Page; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "ports", label: "All ports", icon: ListTree },
  { id: "developer", label: "Developer ports", icon: CodeXml },
  { id: "exposed", label: "Exposed", icon: ShieldAlert },
  { id: "connections", label: "Connections", icon: Network },
  { id: "watchlist", label: "Watchlist", icon: Eye },
];

function useNarrow(px: number) {
  const [narrow, setNarrow] = useState(() => window.innerWidth < px);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${px}px)`);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [px]);
  return narrow;
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a96ff" />
          <stop offset="1" stopColor="#0057d1" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#lg)" />
      <path d="M17 20h30a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3h-7v4h-16v-4h-7a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3z" fill="#fff" />
      <path d="M22 26h20v12H22z" fill="#0b57c9" opacity=".9" />
      <g fill="#fff"><rect x="25" y="29" width="2.6" height="6" rx="1" /><rect x="30.7" y="29" width="2.6" height="6" rx="1" /><rect x="36.4" y="29" width="2.6" height="6" rx="1" /></g>
      <circle cx="49" cy="17" r="6" fill="#3ddc84" stroke="#fff" strokeWidth="2.5" />
    </svg>
  );
}

export function Sidebar() {
  const { page } = useStore(navStore);
  const { navCollapsed } = useStore(settingsStore);
  const narrow = useNarrow(980);
  const collapsed = navCollapsed || narrow;
  const { rows } = useListening();
  const exposed = rows.filter(isExposed).length;

  const item = (id: Page, label: string, Icon: LucideIcon, badge?: number) => {
    const active = page === id;
    return (
      <button
        key={id}
        onClick={() => navigate(id)}
        data-tip={collapsed ? label : undefined}
        data-tip-pos="right"
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-9 w-full items-center gap-3 rounded-[4px] px-3 text-[14px] transition-colors",
          active ? "bg-subtle-hover" : "hover:bg-subtle",
        )}
      >
        {active && <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent" />}
        <Icon size={18} strokeWidth={1.75} className={cn("shrink-0", active && "text-accent")} />
        {!collapsed && <span className="flex-1 truncate text-left">{label}</span>}
        {!collapsed && badge ? <span className="rounded-full bg-subtle-hover px-1.5 text-[11px] leading-5 text-fg2">{badge}</span> : null}
      </button>
    );
  };

  return (
    <nav className={cn("flex shrink-0 flex-col gap-0.5 p-1.5 transition-[width] duration-200", collapsed ? "w-[52px]" : "w-[236px]")}>
      <div className="mb-1 flex h-10 items-center gap-1">
        <button
          onClick={() => updateSettings({ navCollapsed: !navCollapsed })}
          disabled={narrow}
          aria-label="Toggle navigation"
          data-tip="Toggle navigation"
          data-tip-pos="right"
          className="grid size-9 shrink-0 place-items-center rounded-[4px] hover:bg-subtle disabled:pointer-events-none"
        >
          <PanelLeft size={18} strokeWidth={1.75} />
        </button>
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2 pl-1">
            <Logo size={20} />
            <span className="truncate text-[14px] font-semibold">Fluent Port</span>
          </div>
        )}
      </div>
      {NAV.map((n) => item(n.id, n.label, n.icon, n.id === "exposed" && exposed > 0 ? exposed : undefined))}
      <div className="mt-auto" />
      {item("settings", "Settings", Settings)}
    </nav>
  );
}

function UpdatedAt() {
  const { updatedAt } = useStore(tickStore);
  return <span>Updated {fmtTime(updatedAt)}</span>;
}

export function StatusBar() {
  const { rows } = useListening();
  const s = useStore(settingsStore);
  const env = useStore(envStore);
  const exposed = rows.filter(isExposed).length;
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between gap-4 border-t border-stroke px-4 text-[12px] text-fg2">
      <div className="flex min-w-0 items-center gap-3 truncate">
        <span>{rows.length} listening</span>
        <span>{exposed} beyond localhost</span>
        {env.loaded && (
          <span className={cn("inline-flex items-center gap-1", env.elevated ? "text-ok" : "")}>
            {env.elevated ? <ShieldCheck size={13} /> : <Lock size={13} />}
            {env.elevated ? "Administrator" : "Standard user"}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span>{s.autoRefresh && s.refreshMs > 0 ? `Auto-refresh ${fmtInterval(s.refreshMs)}` : "Auto-refresh off"}</span>
        <UpdatedAt />
      </div>
    </footer>
  );
}

export function AdminBanner() {
  const env = useStore(envStore);
  const [hidden, setHidden] = useState(false);
  if (!env.loaded || env.elevated || hidden) return null;
  return (
    <div className="anim-fade mx-6 mt-3 flex items-center gap-3 rounded-lg border border-stroke bg-info-bg px-3 py-2 text-[13px] lg:mx-8">
      <Info size={16} className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1">Running without administrator rights. Some process details may be hidden and system processes cannot be terminated.</span>
      <Button variant="standard" className="h-7 shrink-0" onClick={() => void relaunchAsAdmin()}>Restart as administrator</Button>
      <button onClick={() => setHidden(true)} aria-label="Dismiss" className="grid size-7 place-items-center rounded-[4px] hover:bg-subtle-hover"><X size={14} /></button>
    </div>
  );
}

export function Toaster() {
  const { items } = useStore(toastStore);
  return (
    <div className="pointer-events-none fixed bottom-10 right-4 z-[70] flex w-[340px] flex-col gap-2">
      {items.map((t) => {
        const Icon = t.kind === "success" ? CircleCheck : t.kind === "error" ? CircleX : t.kind === "info" ? Info : TriangleAlert;
        return (
          <div key={t.id} className="anim-toast pointer-events-auto flex gap-3 rounded-lg border border-stroke-strong bg-flyout p-3 shadow-flyout">
            <Icon size={18} className={cn("mt-0.5 shrink-0", t.kind === "success" ? "text-ok" : t.kind === "error" ? "text-bad" : "text-accent")} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{t.title}</div>
              {t.text && <div className="mt-0.5 text-[12px] text-fg2">{t.text}</div>}
              {t.action && (
                <Button className="mt-2 h-7" onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</Button>
              )}
            </div>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="grid size-6 shrink-0 place-items-center rounded-[4px] text-fg2 hover:bg-subtle-hover"><X size={13} /></button>
          </div>
        );
      })}
    </div>
  );
}
