import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { useApp, type Page } from "./lib/app";
import { Toasts, Spinner } from "./components/ui";
import { Apps, Bolt, Broom, Clock, Gear, Home, PieIcon, Search } from "./components/icons";
import Overview from "./pages/Overview";

const Analyzer = lazy(() => import("./pages/Analyzer"));
const History = lazy(() => import("./pages/History"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const Cleanup = lazy(() => import("./pages/Cleanup"));
const AppsPage = lazy(() => import("./pages/AppsPage"));
const Optimize = lazy(() => import("./pages/Optimize"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const NAV: { id: Page; label: string; icon: ReactNode; key: string }[] = [
  { id: "overview", label: "Overview", icon: <Home />, key: "1" },
  { id: "analyzer", label: "Disk analyzer", icon: <PieIcon />, key: "2" },
  { id: "history", label: "Scan history", icon: <Clock />, key: "3" },
  { id: "search", label: "File search", icon: <Search />, key: "4" },
  { id: "cleanup", label: "Cleanup", icon: <Broom />, key: "5" },
  { id: "apps", label: "Apps", icon: <Apps />, key: "6" },
  { id: "optimize", label: "Optimize", icon: <Bolt />, key: "7" },
];

export default function App() {
  const { page, go } = useApp();

  // Keyboard shortcuts: Ctrl+1..7 pages, Ctrl+, settings, Ctrl+F search.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return;
      const hit = NAV.find((n) => n.key === e.key);
      if (hit) {
        e.preventDefault();
        go(hit.id);
      } else if (e.key === ",") {
        e.preventDefault();
        go("settings");
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        go("search");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [go]);

  const view = (() => {
    switch (page) {
      case "overview":
        return <Overview />;
      case "analyzer":
        return <Analyzer />;
      case "history":
        return <History />;
      case "search":
        return <SearchPage />;
      case "cleanup":
        return <Cleanup />;
      case "apps":
        return <AppsPage />;
      case "optimize":
        return <Optimize />;
      default:
        return <SettingsPage />;
    }
  })();

  return (
    <div className="shell">
      <nav className="nav">
        <div className="nav-brand">
          <img src="/icon.svg" width={24} height={24} alt="" />
          Fluent Cleaner
        </div>
        {NAV.map((n) => (
          <button key={n.id} className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => go(n.id)} title={`Ctrl+${n.key}`}>
            {n.icon}
            {n.label}
          </button>
        ))}
        <div className="nav-sp" />
        <button className={`nav-item ${page === "settings" ? "active" : ""}`} onClick={() => go("settings")} title="Ctrl+,">
          <Gear />
          Settings
        </button>
      </nav>
      <main className="main">
        <Suspense
          fallback={
            <div className="page">
              <Spinner />
            </div>
          }
        >
          {view}
        </Suspense>
      </main>
      <Toasts />
    </div>
  );
}
