import { render } from "@solidjs/web";
import "./styles/index.css";
import { Shell } from "./components/Shell";
import { loadSettings } from "./stores/settings";
import { initQueue } from "./stores/queue";
import { initComponents } from "./stores/components";
import { dispatchDrop, go, setPage } from "./stores/nav";
import { onFilesDropped, win } from "./lib/tauri";
import { preloadPages } from "./components/Shell";
import { overviewDropState } from "./stores/drop";

async function boot() {
  await Promise.all([loadSettings(), initQueue()]);
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === ",") { e.preventDefault(); setPage("settings"); }
    else if (e.ctrlKey && e.shiftKey && k === "h") { e.preventDefault(); go("history"); }
    else if (e.ctrlKey && !e.shiftKey && k === "f") { e.preventDefault(); document.getElementById("global-search")?.focus(); }
    else if (e.ctrlKey && k === "o") { e.preventDefault(); window.dispatchEvent(new CustomEvent("fs:add-files")); }
    else if (e.ctrlKey && k === "enter") { e.preventDefault(); window.dispatchEvent(new CustomEvent("fs:start")); }
  });
  // Native text editing context menu is fine inside inputs; elsewhere keep the app feeling native.
  window.addEventListener("contextmenu", (e) => {
    const el = e.target as HTMLElement;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el.closest(".selectable"))) e.preventDefault();
  });
  render(() => <Shell />, document.getElementById("root")!);
  // show the window only after the first frame is painted (no white flash), then warm lazy chunks
  requestAnimationFrame(() => requestAnimationFrame(() => { win.show().catch(() => {}); }));
  initComponents();
  onFilesDropped(dispatchDrop, overviewDropState);
  preloadPages();
}
boot();
