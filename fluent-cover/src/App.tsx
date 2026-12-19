import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Home as HomeIcon, Info, Keyboard, Layers, Lock, Minus, Palette, Settings, Square, X } from "lucide-react";
import Appearance from "./pages/Appearance";
import Covers from "./pages/Covers";
import Home from "./pages/Home";
import Privacy from "./pages/Privacy";
import SettingsPage, { Credits } from "./pages/SettingsPage";
import Shortcuts from "./pages/Shortcuts";
import { api } from "./lib/api";
import { useStore } from "./lib/store";
import { isDark } from "./lib/theme";

type Page = "home" | "covers" | "appearance" | "shortcuts" | "privacy" | "settings";

const NAV: { id: Page; icon: ReactNode }[] = [
  { id: "home", icon: <HomeIcon size={18} /> },
  { id: "covers", icon: <Layers size={18} /> },
  { id: "appearance", icon: <Palette size={18} /> },
  { id: "shortcuts", icon: <Keyboard size={18} /> },
  { id: "privacy", icon: <Lock size={18} /> },
  { id: "settings", icon: <Settings size={18} /> },
];

function TitleBar({ onInfo }: { onInfo: () => void }) {
  const win = getCurrentWindow();
  const [maxed, setMaxed] = useState(false);

  useEffect(() => {
    const sync = () => win.isMaximized().then(setMaxed);
    sync();
    const un = win.onResized(sync);
    return () => {
      un.then((f) => f());
    };
  }, [win]);

  const btn = "grid h-10 w-11 place-items-center transition hover:bg-hover";
  return (
    <div data-tauri-drag-region className="flex h-10 shrink-0 items-center">
      <div data-tauri-drag-region className="flex flex-1 items-center gap-2 pl-4 text-[13px]">
        <img src="/icon.png" alt="" className="pointer-events-none size-4" />
        <span data-tauri-drag-region>Fluent Cover</span>
      </div>
      <button aria-label="Info" className={btn} onClick={onInfo}>
        <Info size={15} />
      </button>
      <button aria-label="Minimize" className={btn} onClick={() => win.minimize()}>
        <Minus size={15} />
      </button>
      <button aria-label="Maximize" className={btn} onClick={() => win.toggleMaximize()}>
        {maxed ? <Copy size={13} /> : <Square size={13} />}
      </button>
      <button aria-label="Close" className={`${btn} hover:bg-[#c42b1c] hover:text-white`} onClick={() => win.close()}>
        <X size={16} />
      </button>
    </div>
  );
}

export default function App() {
  const { s, t, toastMsg } = useStore();
  const [page, setPage] = useState<Page>("home");
  const [credits, setCredits] = useState(false);

  // Show the window only after the first paint to avoid a white flash.
  useEffect(() => {
    requestAnimationFrame(() =>
      api
        .mainReady(isDark(s.themeMode), s.themeMode === "system")
        .then((mica) => document.documentElement.classList.toggle("mica", mica)),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex h-full flex-col bg-bg themed">
      <TitleBar onInfo={() => setCredits(true)} />
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-56 shrink-0 flex-col gap-0.5 bg-side p-2 themed">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              className={`relative flex h-10 items-center gap-3 rounded-md px-3 text-left transition ${
                page === n.id ? "bg-hover font-medium" : "hover:bg-hover"
              }`}
            >
              {page === n.id && <span className="absolute left-0 h-4 w-[3px] rounded bg-accent" />}
              <span className={page === n.id ? "text-accent" : "text-muted"}>{n.icon}</span>
              {t(`nav_${n.id}` as "nav_home")}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto rounded-tl-lg border-l border-t border-stroke bg-layer px-8 pb-8 pt-6 themed">
          <div key={page} className="mx-auto max-w-4xl">
            {page === "home" && <Home go={setPage} />}
            {page === "covers" && <Covers />}
            {page === "appearance" && <Appearance />}
            {page === "shortcuts" && <Shortcuts />}
            {page === "privacy" && <Privacy />}
            {page === "settings" && <SettingsPage />}
          </div>
        </main>
      </div>
      {toastMsg && (
        <div className="pop-in fixed bottom-5 left-1/2 -translate-x-1/2 rounded-md border border-stroke bg-surface2 px-4 py-2 shadow-card">
          {toastMsg}
        </div>
      )}
      <Credits open={credits} onClose={() => setCredits(false)} />
    </div>
  );
}
