import { useEffect, useState, type ReactElement } from "react";
import {
  Record24Regular,
  Record24Filled,
  VideoClip24Regular,
  VideoClip24Filled,
  Settings24Regular,
  Settings24Filled,
  bundleIcon,
} from "@fluentui/react-icons";
import { getAppWindow } from "./tauri";
import { useApp } from "./store";
import { useNow } from "./hooks";
import { formatDuration } from "./i18n";
import { cx } from "./ui";
import { api } from "./api";
import RecordPage from "./pages/RecordPage";
import LibraryPage from "./pages/LibraryPage";
import SettingsPage from "./pages/SettingsPage";

const RecordIcon = bundleIcon(Record24Filled, Record24Regular);
const LibraryIcon = bundleIcon(VideoClip24Filled, VideoClip24Regular);
const SettingsIcon = bundleIcon(Settings24Filled, Settings24Regular);

export type Page = "record" | "library" | "settings";

/** Red pill in the title bar while recording: time + stop. */
function RecPill() {
  const { t, state, stop } = useApp();
  const live = state.phase === "recording";
  const now = useNow(live);
  if (!live) return null;
  return (
    <div className="rec-pill">
      <span className="nav-dot" style={{ margin: 0 }} />
      <span>{formatDuration((now - (state.startedAt ?? now)) / 1000)}</span>
      <button onClick={stop}>{t("stop")}</button>
    </div>
  );
}

function TitleBar() {
  const { t } = useApp();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const win = getAppWindow();
    const sync = () => win.isMaximized().then(setMaximized).catch(() => undefined);
    sync();
    const off = win.onResized(sync);
    return () => {
      off.then((f) => f());
    };
  }, []);

  const win = getAppWindow();
  return (
    <header className="titlebar">
      {/* Drag area. Double-click toggles maximize. */}
      <div className="titlebar-drag" data-tauri-drag-region>
        <img src="/icon.svg" alt="" />
        <span className="titlebar-title">{t("appName")}</span>
      </div>
      <RecPill />
      <div className="flex">
        <button className="caption-btn" title={t("minimize")} aria-label={t("minimize")} onClick={() => win.minimize()}>
          &#xE921;
        </button>
        <button
          className="caption-btn"
          title={maximized ? t("restore") : t("maximize")}
          aria-label={maximized ? t("restore") : t("maximize")}
          onClick={() => win.toggleMaximize()}
        >
          {maximized ? "" : ""}
        </button>
        <button className="caption-btn close" title={t("close")} aria-label={t("close")} onClick={() => win.close()}>
          &#xE8BB;
        </button>
      </div>
    </header>
  );
}

export default function App() {
  const { ready, dark, settings, backdropOk, t, state } = useApp();
  const [page, setPage] = useState<Page>("record");

  // Show the native window only after the first frame is painted: fast, no flash.
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => api.appReady().catch(() => undefined), 30);
    return () => window.clearTimeout(id);
  }, [ready]);

  if (!ready) return null;

  const solid = !backdropOk;
  const busy = state.phase === "recording" || state.phase === "waiting";
  const items: { id: Page; label: string; icon: ReactElement }[] = [
    { id: "record", label: t("navRecord"), icon: <RecordIcon /> },
    { id: "library", label: t("navLibrary"), icon: <LibraryIcon /> },
  ];

  return (
    <div className={cx("shell", solid && "solid", !solid && settings.backdrop === "smoke" && "smoke", !dark && "light")}>
      <TitleBar />
      <div className="body">
        <nav className="nav">
          {items.map((i) => (
            <button key={i.id} className={cx("nav-item", page === i.id && "active")} onClick={() => setPage(i.id)}>
              {i.icon}
              <span>{i.label}</span>
              {i.id === "record" && busy && <span className="nav-dot" />}
            </button>
          ))}
          <div className="nav-spacer" />
          <button className={cx("nav-item", page === "settings" && "active")} onClick={() => setPage("settings")}>
            <SettingsIcon />
            <span>{t("navSettings")}</span>
          </button>
        </nav>
        <main className="content">
          {page === "record" && <RecordPage go={setPage} />}
          {page === "library" && <LibraryPage />}
          {page === "settings" && <SettingsPage />}
        </main>
      </div>
    </div>
  );
}
