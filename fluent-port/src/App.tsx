import { useEffect } from "react";
import { AdminBanner, Sidebar, StatusBar, Toaster } from "./components/Chrome";
import { KillDialog, RowDetails } from "./components/Details";
import { resolveLang } from "./lib/i18n";
import { navStore, useAppearance, useWatchNotifier } from "./lib/app";
import { configureScanner, loadEnv } from "./lib/scanner";
import { settingsStore } from "./lib/settings";
import { useShortcuts } from "./lib/shortcuts";
import { useStore } from "./lib/store";
import { ConnectionsPage } from "./pages/ConnectionsPage";
import { Overview } from "./pages/Overview";
import { PortsPage } from "./pages/PortsPage";
import { SettingsPage } from "./pages/Settings";

export default function App() {
  const { page } = useStore(navStore);
  const s = useStore(settingsStore);
  const lang = resolveLang(s.language);

  useAppearance();
  useShortcuts();
  useWatchNotifier();

  const wantConnections = page === "connections" && s.inspectConnections;
  useEffect(() => {
    configureScanner({ includeConnections: wantConnections, intervalMs: s.refreshMs, auto: s.autoRefresh });
  }, [wantConnections, s.refreshMs, s.autoRefresh]);
  useEffect(() => void loadEnv(), []);

  return (
    <div key={lang} className="flex h-full">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-lg border-l border-t border-stroke bg-content">
        <AdminBanner />
        <div className="flex min-h-0 flex-1">
          <div key={page} className="flex min-w-0 flex-1 flex-col">
            {page === "overview" && <Overview />}
            {page === "ports" && <PortsPage kind="all" />}
            {page === "developer" && <PortsPage kind="developer" />}
            {page === "exposed" && <PortsPage kind="exposed" />}
            {page === "watchlist" && <PortsPage kind="watch" />}
            {page === "connections" && <ConnectionsPage />}
            {page === "settings" && <SettingsPage />}
          </div>
          {page !== "settings" && page !== "connections" && <RowDetails />}
        </div>
        <StatusBar />
      </main>
      <KillDialog />
      <Toaster />
    </div>
  );
}
