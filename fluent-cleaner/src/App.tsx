import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { PageActive } from "./lib/page";
import { useApp, type Page } from "./lib/app";
import { useT } from "./lib/settings";
import { PageSkeleton, Toasts } from "./components/ui";
import TitleBar from "./components/TitleBar";
import { Apps, Bolt, Broom, Clock, Gear, Home, PieIcon, Search } from "./components/icons";
import Overview from "./pages/Overview";

const Analyzer = lazy(() => import("./pages/Analyzer"));
const History = lazy(() => import("./pages/History"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const Cleanup = lazy(() => import("./pages/Cleanup"));
const AppsPage = lazy(() => import("./pages/AppsPage"));
const Optimize = lazy(() => import("./pages/Optimize"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const NAV: { id: Page; label: string; icon: ReactNode; key: string; sep?: boolean }[] = [
  { id: "overview", label: "Overview", icon: <Home />, key: "1" },
  { id: "analyzer", label: "Disk analyzer", icon: <PieIcon />, key: "2" },
  { id: "history", label: "History", icon: <Clock />, key: "3" },
  { id: "search", label: "File search", icon: <Search />, key: "4" },
  { id: "cleanup", label: "Cleanup", icon: <Broom />, key: "5", sep: true },
  { id: "apps", label: "Apps", icon: <Apps />, key: "6" },
  { id: "optimize", label: "Optimize", icon: <Bolt />, key: "7" },
];

// Warm the page chunks after first paint so switching pages never shows a spinner.
const preload = () => [import("./pages/Analyzer"), import("./pages/History"), import("./pages/SearchPage"), import("./pages/Cleanup"), import("./pages/AppsPage"), import("./pages/Optimize"), import("./pages/SettingsPage")];

export default function App() {
  useEffect(() => {
    const id = window.setTimeout(preload, 600);
    return () => clearTimeout(id);
  }, []);
  const { page, go } = useApp();
  const t = useT();

  // Ctrl+1..7 pages, Ctrl+F search, Ctrl+, settings.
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

  // Pages stay mounted once opened, so switching tabs never reloads or rescans.
  const [seen, setSeen] = useState<Page[]>([page]);
  if (!seen.includes(page)) setSeen([...seen, page]);
  const render = (p: Page) => {
    switch (p) {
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
  };

  return (
    <div className="app">
      <TitleBar />
      <div className="body">
        <nav className="nav">
          {NAV.map((n) => (
            <div key={n.id} style={{ display: "contents" }}>
              {n.sep && <div className="nav-sep" />}
              <button className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => go(n.id)} title={`Ctrl+${n.key}`}>
                {n.icon}
                {t(n.label)}
              </button>
            </div>
          ))}
          <div className="nav-sp" />
          <button className={`nav-item ${page === "settings" ? "active" : ""}`} onClick={() => go("settings")} title="Ctrl+,">
            <Gear />
            {t("Settings")}
          </button>
        </nav>
        <main className="pane">
          {seen.map((p) => (
            <div key={p} className="page-host" hidden={p !== page}>
              <PageActive.Provider value={p === page}>
                <Suspense fallback={<PageSkeleton />}>{render(p)}</Suspense>
              </PageActive.Provider>
            </div>
          ))}
        </main>
      </div>
      <Toasts />
    </div>
  );
}
