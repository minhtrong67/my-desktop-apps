import { createSignal, onSettled } from "solid-js";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { Menu } from "@tauri-apps/api/menu";
import { save } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { capUrl, errMsg, sendBytes } from "../lib/ipc";
import { t } from "../lib/i18n";
import { useAppChrome } from "../lib/app";

export default function Pin() {
  useAppChrome(false);
  const id = new URLSearchParams(location.hash.slice(1)).get("pin") ?? "0";
  const url = capUrl(`doc/${id}`);
  const win = getCurrentWindow();
  const [opacity, setOpacity] = createSignal(1);

  const blob = async () => (await fetch(url)).blob();
  const close = () => void win.close();

  const menu = async (e: MouseEvent) => {
    e.preventDefault();
    const m = await Menu.new({
      items: [
        { id: "copy", text: t("Copy image"), action: () => void blob().then((b) => sendBytes("editor_output", b, { "x-action": "copy" })).catch((x) => console.error(errMsg(x))) },
        {
          id: "save", text: t("Save as…"),
          action: () => void (async () => {
            const b = await blob();
            const path = await save({ defaultPath: "Pinned image.png", filters: [{ name: "PNG", extensions: ["png"] }] });
            if (path) await sendBytes("editor_output", b, { "x-action": "save_as", "x-path": encodeURIComponent(path) });
          })(),
        },
        { id: "edit", text: t("Open in editor"), action: () => void invoke("open_doc_in_editor", { id: Number(id) }) },
        { item: "Separator" },
        { id: "close", text: t("Close pin"), action: close },
      ],
    });
    await m.popup();
  };

  onSettled(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const wheel = (e: WheelEvent) => {
    const dy = e.deltaY || e.deltaX;
    if (e.ctrlKey) {
      e.preventDefault();
      const f = dy < 0 ? 1.08 : 1 / 1.08;
      const w = Math.max(60, Math.round(window.innerWidth * f)), h = Math.max(60, Math.round(window.innerHeight * f));
      void win.setSize(new LogicalSize(w, h));
    } else if (e.shiftKey) {
      e.preventDefault();
      setOpacity((o) => Math.max(0.1, Math.min(1, o + (dy < 0 ? 0.05 : -0.05))));
    }
  };

  return (
    <div class="fixed inset-0" onWheel={wheel} onContextMenu={(e) => void menu(e)} onDblClick={close}
      onPointerDown={(e) => { if (e.button === 0) void win.startDragging(); }}>
      <img src={url} alt="" draggable={false} class="w-full h-full block" style={{ opacity: opacity(), "object-fit": "fill", "border-radius": "2px" }} />
    </div>
  );
}
