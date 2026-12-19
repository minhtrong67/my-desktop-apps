import { tr } from "../lib/i18n";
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
          <stop offset="0" stopColor="#4da8ff" />
          <stop offset="1" stopColor="#0a58d6" />
        </linearGradient>
      </defs>
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="13.2" fill="url(#lg)" />
      <rect x="13" y="21" width="38" height="24" rx="4.5" fill="#fff" />
      <rect x="24" y="44" width="16" height="7" fill="#fff" />
      <rect x="19.5" y="26" width="25" height="14" rx="2.2" fill="#0a58d6" />
      <g fill="#fff"><rect x="25.2" y="29.5" width="2.8" height="8" rx="1.3" /><rect x="31.3" y="29.5" width="2.8" height="8" rx="1.3" /><rect x="37.4" y="29.5" width="2.8" height="8" rx="1.3" /></g>
      <circle cx="47.5" cy="16.5" r="7.6" fill="#fff" />
      <circle cx="47.5" cy="16.5" r="5.3" fill="#34d37d" />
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
    <nav className={cn("flex shrink-0 flex-col gap-0.5 p-1.5", collapsed ? "w-[52px]" : "w-[236px]")}>
      <div className="mb-1 flex h-10 items-center gap-1">
        <button
          onClick={() => updateSettings({ navCollapsed: !navCollapsed })}
          disabled={narrow}
          aria-label={tr("Toggle navigation")}
          data-tip={tr("Toggle navigation")}
          data-tip-pos="right"
          className="grid size-9 shrink-0 place-items-center rounded-[4px] hover:bg-subtle disabled:pointer-events-none"
        >
          <PanelLeft size={18} strokeWidth={1.75} />
        </button>
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2 pl-1">
            <Logo size={20} />
            <span className="truncate text-[14px] font-semibold">{tr("Fluent Port")}</span>
          </div>
        )}
      </div>
      {NAV.map((n) => item(n.id, tr(n.label), n.icon, n.id === "exposed" && exposed > 0 ? exposed : undefined))}
      <div className="mt-auto" />
      {item("settings", tr("Settings"), Settings)}
    </nav>
  );
}

function UpdatedAt() {
  const { updatedAt } = useStore(tickStore);
  return <span>{tr("Updated {time}", { time: fmtTime(updatedAt) })}</span>;
}

export function StatusBar() {
  const { rows } = useListening();
  const s = useStore(settingsStore);
  const env = useStore(envStore);
  const exposed = rows.filter(isExposed).length;
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between gap-4 border-t border-stroke px-4 text-[12px] text-fg2">
      <div className="flex min-w-0 items-center gap-3 truncate">
        <span>{tr("{n} listening", { n: rows.length })}</span>
        <span>{tr("{n} beyond localhost", { n: exposed })}</span>
        {env.loaded && (
          <span className={cn("inline-flex items-center gap-1", env.elevated ? "text-ok" : "")}>
            {env.elevated ? <ShieldCheck size={13} /> : <Lock size={13} />}
            {env.elevated ? tr("Administrator") : tr("Standard user")}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span>{s.autoRefresh && s.refreshMs > 0 ? tr("Auto-refresh {n}", { n: fmtInterval(s.refreshMs) }) : tr("Auto-refresh off")}</span>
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
      <span className="min-w-0 flex-1">{tr("Running without administrator rights. Some process details may be hidden and system processes cannot be terminated.")}</span>
      <Button variant="standard" className="h-7 shrink-0" onClick={() => void relaunchAsAdmin()}>{tr("Restart as administrator")}</Button>
      <button onClick={() => setHidden(true)} aria-label={tr("Dismiss")} className="grid size-7 place-items-center rounded-[4px] hover:bg-subtle-hover"><X size={14} /></button>
    </div>
  );
}

export function Toaster() {
  const { items } = useStore(toastStore);
  return (
    <div className="pointer-events-none fixed bottom-10 right-4 z-[70] flex w-[340px] flex-col gap-2">
      {items.map((ti) => {
        const Icon = ti.kind === "success" ? CircleCheck : ti.kind === "error" ? CircleX : ti.kind === "info" ? Info : TriangleAlert;
        return (
          <div key={ti.id} className="anim-toast pointer-events-auto flex gap-3 rounded-lg border border-stroke-strong bg-flyout p-3 shadow-flyout">
            <Icon size={18} className={cn("mt-0.5 shrink-0", ti.kind === "success" ? "text-ok" : ti.kind === "error" ? "text-bad" : "text-accent")} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{ti.title}</div>
              {ti.text && <div className="mt-0.5 text-[12px] text-fg2">{ti.text}</div>}
              {ti.action && (
                <Button className="mt-2 h-7" onClick={() => { ti.action!.run(); dismissToast(ti.id); }}>{ti.action.label}</Button>
              )}
            </div>
            <button onClick={() => dismissToast(ti.id)} aria-label={tr("Dismiss")} className="grid size-6 shrink-0 place-items-center rounded-[4px] text-fg2 hover:bg-subtle-hover"><X size={13} /></button>
          </div>
        );
      })}
    </div>
  );
}
