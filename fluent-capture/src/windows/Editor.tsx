import { Show, createSignal, onSettled } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, capUrl, errMsg, sendBytes } from "../lib/ipc";
import { toast, useAppChrome } from "../lib/app";
import { ToastHost } from "../components/ui";
import { Markup, canvasFromImage, loadImage, type Ann, type Style, type Tool } from "../features/markup/engine";
import { StyleRow, ToolButtons } from "../features/markup/ToolStrip";

export default function Editor() {
  useAppChrome(true);
  let stage!: HTMLDivElement;
  let host!: HTMLDivElement;
  const [m, setM] = createSignal<Markup | null>(null);
  const [rev, setRev] = createSignal(0);
  const [zoom, setZoom] = createSignal(1);
  const [tool, setToolSig] = createSignal<Tool>("select");
  const [style, setStyleSig] = createSignal<Style>({ color: "#ff3b30", width: 4, opacity: 1 });
  const [text, setText] = createSignal<{ ann: Ann; value: string } | null>(null);
  const [crop, setCrop] = createSignal<{ x: number; y: number; w: number; h: number } | null>(null);
  const [cropping, setCropping] = createSignal(false);
  const [picking, setPicking] = createSignal(false);
  const [picked, setPicked] = createSignal("");
  const [resizeOpen, setResizeOpen] = createSignal(false);
  const [rw, setRw] = createSignal(0);
  const [rh, setRh] = createSignal(0);
  const [panning, setPanning] = createSignal(false);
  let cropStart: { x: number; y: number } | null = null;
  let panStart: { x: number; y: number; sl: number; st: number } | null = null;
  const bump = () => setRev((r) => r + 1);

  const attach = (mm: Markup) => {
    mm.onChange = bump;
    mm.onEditText = (a) => setText(a ? { ann: a, value: a.text } : null);
    mm.tool = tool(); mm.style = { ...style() };
    setM(mm);
    host.replaceChildren(mm.canvas);
    mm.canvas.style.cssText = "width:100%;height:100%;display:block";
    requestAnimationFrame(fit);
    bump();
  };

  const loadDoc = async (id: string | number) => {
    try {
      const im = await loadImage(capUrl(`doc/${id}?v=${Date.now()}`));
      attach(new Markup(canvasFromImage(im, 0, 0, im.naturalWidth, im.naturalHeight)));
    } catch (e) { toast(errMsg(e), "error"); }
  };

  const fit = () => {
    const mm = m();
    if (!mm || !stage) return;
    const z = Math.min((stage.clientWidth - 48) / mm.width, (stage.clientHeight - 48) / mm.height, 1);
    setZoom(Math.max(0.05, z));
  };

  onSettled(() => {
    const id = new URLSearchParams(location.hash.slice(1)).get("doc");
    if (id) void loadDoc(id);
    let un: (() => void) | undefined;
    void listen<number>("editor-load", (e) => void loadDoc(e.payload)).then((u) => (un = u));
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", fit);
    return () => { un?.(); window.removeEventListener("keydown", key); window.removeEventListener("resize", fit); };
  });

  const view = () => { rev(); return m(); };
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "INPUT") return;
    const mm = m(), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === "o") { e.preventDefault(); void openFile(); return; }
    if (!mm) return;
    if (mod && k === "z") { e.preventDefault(); mm.undo(); bump(); }
    else if (mod && k === "y") { e.preventDefault(); mm.redo(); bump(); }
    else if (mod && k === "s") { e.preventDefault(); void saveAs(); }
    else if (mod && k === "c" && !window.getSelection()?.toString()) { e.preventDefault(); void output("copy"); }
    else if ((k === "delete" || k === "backspace") && mm.selected != null) { mm.deleteSelected(); bump(); }
    else if (mod && (k === "=" || k === "+")) { e.preventDefault(); setZoom((z) => Math.min(8, z * 1.2)); }
    else if (mod && k === "-") { e.preventDefault(); setZoom((z) => Math.max(0.05, z / 1.2)); }
    else if (mod && k === "0") { e.preventDefault(); fit(); }
    else if (k === "escape") { setCropping(false); setCrop(null); setPicking(false); }
  };

  const openFile = async () => {
    const p = await open({ multiple: false, filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "bmp"] }] });
    if (typeof p === "string") void api.openImageFile(p).catch((e) => toast(errMsg(e), "error"));
  };
  const blobOf = (type: "image/png" | "image/jpeg") => m()!.toBlob(type, 0.92);
  const output = async (action: "copy" | "pin") => {
    if (!m()) return;
    try { await sendBytes("editor_output", await blobOf("image/png"), { "x-action": action }); if (action === "copy") toast(t("Copied")); }
    catch (e) { toast(errMsg(e), "error"); }
  };
  const saveAs = async () => {
    if (!m()) return;
    const path = await save({ defaultPath: "image.png", filters: [{ name: "PNG", extensions: ["png"] }, { name: "JPEG", extensions: ["jpg", "jpeg"] }] });
    if (!path) return;
    try {
      const jpeg = /\.jpe?g$/i.test(path);
      await sendBytes("editor_output", await blobOf(jpeg ? "image/jpeg" : "image/png"), { "x-action": "save_as", "x-path": encodeURIComponent(path) });
      toast(t("Saved"));
    } catch (e) { toast(errMsg(e), "error"); }
  };

  // ---- pointer on canvas (annotation / crop / picker / pan)
  const toImg = (e: PointerEvent) => {
    const c = m()!.canvas, r = c.getBoundingClientRect(), s = c.width / r.width;
    return { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s, s };
  };
  const down = (e: PointerEvent) => {
    const mm = m();
    if (!mm) return;
    if (e.button === 1 || (e.button === 0 && e.altKey)) { e.preventDefault(); panStart = { x: e.clientX, y: e.clientY, sl: stage.scrollLeft, st: stage.scrollTop }; setPanning(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); return; }
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = toImg(e);
    if (picking()) {
      const px = mm.pixelAt(p.x, p.y);
      if (px) { const h = "#" + px.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase(); setPicked(h); void api.copyText(h).then(() => toast(`${t("Copied")} ${h}`)); }
      return;
    }
    if (cropping()) { cropStart = { x: p.x, y: p.y }; setCrop({ x: p.x, y: p.y, w: 0, h: 0 }); return; }
    commitText();
    mm.pointerDown(p.x, p.y, p.s, e.detail);
    mm.render(); bump();
  };
  const move = (e: PointerEvent) => {
    const mm = m();
    if (!mm) return;
    if (panStart) { stage.scrollLeft = panStart.sl - (e.clientX - panStart.x); stage.scrollTop = panStart.st - (e.clientY - panStart.y); return; }
    const p = toImg(e);
    if (cropping() && cropStart) {
      const x = Math.max(0, Math.min(p.x, mm.width)), y = Math.max(0, Math.min(p.y, mm.height));
      setCrop({ x: Math.min(cropStart.x, x), y: Math.min(cropStart.y, y), w: Math.abs(x - cropStart.x), h: Math.abs(y - cropStart.y) });
      return;
    }
    mm.pointerMove(p.x, p.y, p.s);
  };
  const up = () => {
    panStart = null; setPanning(false); cropStart = null;
    if (!cropping() && !picking()) { m()?.pointerUp(); bump(); }
  };
  const wheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom((z) => Math.max(0.05, Math.min(8, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
  };

  const commitText = () => {
    const te = text();
    if (!te) return;
    setText(null);
    m()?.setText(te.ann, te.value);
    bump();
  };

  const chooseTool = (x: Tool) => { setToolSig(x); setCropping(false); setPicking(false); const mm = m(); if (mm) { mm.tool = x; } bump(); };
  const changeStyle = (p: Partial<Style>) => { setStyleSig((s) => ({ ...s, ...p })); const mm = m(); if (mm) mm.applyStyle(p); bump(); };

  const applyCrop = () => {
    const c = crop(), mm = m();
    if (c && mm && c.w > 2 && c.h > 2) mm.crop(c.x, c.y, c.w, c.h);
    setCrop(null); setCropping(false); requestAnimationFrame(fit); bump();
  };
  const imgOp = (fn: (mm: Markup) => void) => { const mm = m(); if (!mm) return; fn(mm); mm.canvas.style.cssText = "width:100%;height:100%;display:block"; requestAnimationFrame(fit); bump(); };

  const IconBtn = (p: { icon: "undo" | "zoomIn" | "zoomOut" | "fit" | "crop" | "rotateR" | "rotateL" | "flipH" | "flipV" | "pipette" | "image" | "save" | "copy" | "pin" | "plus"; title: string; onClick: () => void; active?: boolean; disabled?: boolean }) => (
    <button class={["icon-btn", { active: p.active }]} title={p.title} aria-label={p.title} disabled={p.disabled} onClick={p.onClick}><Icon n={p.icon} size={17} /></button>
  );

  return (
    <div class="flex flex-col h-full mica-tint">
      <div class="flex flex-wrap items-center gap-0.5 px-2 pt-2 pb-1">
        <IconBtn icon="image" title={`${t("Open image")} (Ctrl+O)`} onClick={() => void openFile()} />
        <IconBtn icon="save" title={`${t("Save as…")} (Ctrl+S)`} onClick={() => void saveAs()} disabled={!view()} />
        <IconBtn icon="copy" title={`${t("Copy image")} (Ctrl+C)`} onClick={() => void output("copy")} disabled={!view()} />
        <IconBtn icon="pin" title={t("Pin to screen")} onClick={() => void output("pin")} disabled={!view()} />
        <div class="tool-sep" />
        <ToolButtons tool={tool()} onTool={chooseTool} style={style()} onStyle={changeStyle}
          canUndo={view()?.canUndo ?? false} canRedo={view()?.canRedo ?? false}
          onUndo={() => { m()?.undo(); bump(); }} onRedo={() => { m()?.redo(); bump(); }} onClear={() => { m()?.clear(); bump(); }} />
        <div class="tool-sep" />
        <IconBtn icon="crop" title={t("Crop")} active={cropping()} disabled={!view()} onClick={() => { setCropping(!cropping()); setPicking(false); setCrop(null); }} />
        <IconBtn icon="rotateL" title={`${t("Rotate")} ↺`} disabled={!view()} onClick={() => imgOp((x) => x.rotate(-1))} />
        <IconBtn icon="rotateR" title={`${t("Rotate")} ↻`} disabled={!view()} onClick={() => imgOp((x) => x.rotate(1))} />
        <IconBtn icon="flipH" title={`${t("Flip")} ↔`} disabled={!view()} onClick={() => imgOp((x) => x.flip("h"))} />
        <IconBtn icon="flipV" title={`${t("Flip")} ↕`} disabled={!view()} onClick={() => imgOp((x) => x.flip("v"))} />
        <button class="btn btn-subtle" disabled={!view()} onClick={() => { setRw(m()!.width); setRh(m()!.height); setResizeOpen(true); }}>{t("Resize")}</button>
        <IconBtn icon="pipette" title={t("Pick a color")} active={picking()} disabled={!view()} onClick={() => { setPicking(!picking()); setCropping(false); }} />
        <Show when={picked()}><span class="kbd selectable">{picked()}</span></Show>
        <div class="flex-1" />
        <IconBtn icon="zoomOut" title={t("Zoom out")} onClick={() => setZoom((z) => Math.max(0.05, z / 1.2))} />
        <span class="w-12 text-center text-[12px]">{Math.round(zoom() * 100)}%</span>
        <IconBtn icon="zoomIn" title={t("Zoom in")} onClick={() => setZoom((z) => Math.min(8, z * 1.2))} />
        <IconBtn icon="fit" title={`${t("Fit")} (Ctrl+0)`} onClick={fit} />
      </div>
      <Show when={view() && !cropping()}><div class="px-2"><StyleRow tool={tool()} onTool={chooseTool} style={style()} onStyle={changeStyle} canUndo={false} canRedo={false} onUndo={() => {}} onRedo={() => {}} onClear={() => {}} /></div></Show>
      <Show when={cropping()}>
        <div class="flex items-center gap-2 px-3 py-1">
          <span class="subtitle">{crop() ? `${Math.round(crop()!.w)} × ${Math.round(crop()!.h)}` : t("Crop")}</span>
          <button class="btn btn-primary" disabled={!crop() || crop()!.w < 3} onClick={applyCrop}><Icon n="check" size={15} />{t("Apply")}</button>
          <button class="btn" onClick={() => { setCropping(false); setCrop(null); }}>{t("Cancel")}</button>
        </div>
      </Show>

      <div ref={stage} class="flex-1 overflow-auto relative m-2 mt-1 rounded-lg" style={{ background: "var(--hover)", cursor: panning() ? "grabbing" : "default" }} onWheel={wheel}>
        <Show when={!view()}>
          <div class="absolute inset-0 grid place-items-center subtitle">{t("No image loaded")}</div>
        </Show>
        <div class="relative mx-auto my-6" style={{ width: `${(view()?.width ?? 1) * zoom()}px`, height: `${(view()?.height ?? 1) * zoom()}px`, display: view() ? "block" : "none", "box-shadow": "0 2px 14px rgba(0,0,0,.35)",
          cursor: cropping() || picking() ? "crosshair" : tool() === "select" ? "default" : "crosshair",
          background: "repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%) 50% / 16px 16px", "touch-action": "none" }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up}>
          <div ref={host} class="absolute inset-0" />
          <Show when={cropping() && crop()}>
            {(c) => (
              <div class="absolute pointer-events-none" style={{ left: `${c().x * zoom()}px`, top: `${c().y * zoom()}px`, width: `${c().w * zoom()}px`, height: `${c().h * zoom()}px`, "box-shadow": "0 0 0 9999px rgba(0,0,0,.5)", outline: "1.5px solid var(--accent)" }} />
            )}
          </Show>
          <Show when={text()}>
            {(te) => (
              <textarea class="absolute selectable" ref={(el) => setTimeout(() => el.focus(), 0)} value={te().value}
                onInput={(e) => setText({ ...te(), value: e.currentTarget.value })} onBlur={commitText}
                onKeyDown={(e) => { if (e.key === "Escape" || (e.key === "Enter" && e.ctrlKey)) { e.preventDefault(); commitText(); } }}
                style={{ left: `${te().ann.x1 * zoom()}px`, top: `${te().ann.y1 * zoom()}px`, "font-size": `${te().ann.size * zoom()}px`, color: te().ann.color, "min-width": "90px", "line-height": "1.25",
                  background: "rgba(255,255,255,.12)", border: "1px dashed var(--accent)", outline: "none", resize: "both", padding: "0", "font-family": "Segoe UI, system-ui, sans-serif" }} />
            )}
          </Show>
        </div>
      </div>

      <Show when={resizeOpen()}>
        <div class="dialog-back" onClick={() => setResizeOpen(false)}>
          <div class="dialog" onClick={(e) => e.stopPropagation()}>
            <div class="text-[18px] font-semibold mb-3">{t("Image size")}</div>
            <div class="flex items-center gap-2 mb-5">
              <label class="flex items-center gap-2">{t("Width")}<input class="input w-24" type="number" min="1" value={rw()} onInput={(e) => { const v = Number(e.currentTarget.value); setRw(v); setRh(Math.round((v * m()!.height) / m()!.width)); }} /></label>
              <label class="flex items-center gap-2">{t("Height")}<input class="input w-24" type="number" min="1" value={rh()} onInput={(e) => { const v = Number(e.currentTarget.value); setRh(v); setRw(Math.round((v * m()!.width) / m()!.height)); }} /></label>
            </div>
            <div class="flex justify-end gap-2">
              <button class="btn" onClick={() => setResizeOpen(false)}>{t("Cancel")}</button>
              <button class="btn btn-primary" onClick={() => { setResizeOpen(false); imgOp((x) => x.resizeImage(rw(), rh())); }}>{t("Apply")}</button>
            </div>
          </div>
        </div>
      </Show>
      <ToastHost />
    </div>
  );
}
