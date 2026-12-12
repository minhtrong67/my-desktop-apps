import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { app, confirmDialog, t, useApp, useT } from "../lib/store";
import { isTauri } from "../lib/tauri";

/** Caption glyphs drawn as SVG so they stay sharp at every display scale and do not depend on an icon font. */
const Glyph = {
  min: <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0 5.5h10" stroke="currentColor" strokeWidth="1" /></svg>,
  max: <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><rect x=".5" y=".5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1" /></svg>,
  restore: <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2.5 2.5V1.5A1 1 0 0 1 3.5.5h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" fill="none" stroke="currentColor" strokeWidth="1" /><rect x=".5" y="2.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1" /></svg>,
  close: <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" strokeWidth="1" /></svg>,
};

/** Fluent title bar: icon and title on the left, caption buttons on the right, the rest drags the window. */
export function TitleBar() {
  const tt = useT();
  const view = useApp((s) => s.view);
  const current = useApp((s) => s.current);
  const [maxed, setMaxed] = useState(false);
  const title = view === "gallery" || !current ? tt("app") : `${current.split(/[\\/]/).pop()} - ${tt("app")}`;

  useEffect(() => {
    if (!isTauri) return;
    const win = getCurrentWindow();
    const sync = () => win.isMaximized().then(setMaxed).catch(() => {});
    sync();
    const off = win.onResized(sync);
    // closing with unsaved edits asks first (the close button, Alt+F4 and the taskbar all end up here)
    const offClose = win.onCloseRequested(async (e) => {
      if (!app.get().editorDirty) return;
      e.preventDefault();
      const ok = await confirmDialog({ title: t("ed.discardTitle"), desc: t("ed.discardDesc"), confirm: t("ed.discard"), kind: "danger" });
      if (ok) await win.destroy();
    });
    return () => { off.then((f) => f()); offClose.then((f) => f()); };
  }, []);

  useEffect(() => { document.title = title; if (isTauri) getCurrentWindow().setTitle(title).catch(() => {}); }, [title]);

  const win = () => getCurrentWindow();
  return (
    <header data-tauri-drag-region className="titlebar" onDoubleClick={() => isTauri && win().toggleMaximize()}>
      <img src="/icon.svg" alt="" className="titlebar-icon" draggable={false} />
      <span className="titlebar-title">{title}</span>
      {isTauri && (
        <div className="caption" onDoubleClick={(e) => e.stopPropagation()}>
          <button tabIndex={-1} aria-label={tt("win.min")} onClick={() => win().minimize()}>{Glyph.min}</button>
          <button tabIndex={-1} aria-label={maxed ? tt("win.restore") : tt("win.max")} onClick={() => win().toggleMaximize()}>{maxed ? Glyph.restore : Glyph.max}</button>
          <button tabIndex={-1} aria-label={tt("close")} className="close" onClick={() => win().close()}>{Glyph.close}</button>
        </div>
      )}
    </header>
  );
}
