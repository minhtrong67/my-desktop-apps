import { useEffect, useState } from "react";
import { appWindow } from "../tauri.js";
import { CapClose, CapMax, CapMin, CapRestore, Logo, Sliders } from "./Icons.jsx";

// Thanh tiêu đề tự vẽ: kéo để di chuyển, bấm đúp để phóng to, kèm nút cài đặt và 3 nút cửa sổ
export default function TitleBar({ t, settingsOpen, onSettings }) {
  const [max, setMax] = useState(false);
  const [active, setActive] = useState(() => document.hasFocus());

  useEffect(() => {
    const w = appWindow();
    let off;
    let dead = false;
    const sync = () => w?.isMaximized().then((v) => !dead && setMax(v)).catch(() => {});
    sync();
    w?.onResized(sync).then((u) => (dead ? u() : (off = u))).catch(() => {});
    const on = () => setActive(true);
    const out = () => setActive(false);
    addEventListener("focus", on);
    addEventListener("blur", out);
    return () => {
      dead = true;
      off?.();
      removeEventListener("focus", on);
      removeEventListener("blur", out);
    };
  }, []);

  const run = (fn) => () => {
    try {
      fn(appWindow())?.catch?.(() => {});
    } catch {}
  };

  return (
    <header className={`tb ${active ? "" : "idle"}`} data-tauri-drag-region>
      <div className="tb-app" data-tauri-drag-region>
        <Logo size={16} small />
        <span>Site Launcher</span>
      </div>
      <div className="tb-fill" data-tauri-drag-region />
      <button
        type="button"
        className={`tb-gear ${settingsOpen ? "on" : ""}`}
        aria-label={t("settings")}
        aria-expanded={settingsOpen}
        data-tip={t("settings")}
        onClick={onSettings}
      >
        <Sliders size={16} />
      </button>
      <div className="caps">
        <button type="button" className="cap" aria-label={t("minimize")} onClick={run((w) => w.minimize())}>
          <CapMin />
        </button>
        <button type="button" className="cap" aria-label={t(max ? "restore" : "maximize")} onClick={run((w) => w.toggleMaximize())}>
          {max ? <CapRestore /> : <CapMax />}
        </button>
        <button type="button" className="cap close" aria-label={t("closeWindow")} onClick={run((w) => w.close())}>
          <CapClose />
        </button>
      </div>
    </header>
  );
}
