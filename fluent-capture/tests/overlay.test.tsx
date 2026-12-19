import { describe, it, expect, vi } from "vitest";
import { render } from "@solidjs/web";
import { flush } from "solid-js";

const settings: any = {
  theme: "light", language: "en", showTray: true, closeToTray: true, startWithWindows: false, shortcuts: [], shortcutsPaused: false,
  defaultMode: "rectangle", quickMarkup: true, autoCopy: true, autoSave: false, saveDir: "", format: "png", jpegQuality: 90,
  notifications: true, delay: 0, magnetic: true, ocrLanguage: "auto", ocrAutoCopy: true, ocrKeepBreaks: true, ocrDetectSensitive: true, recordingDir: "",
};
const handlers: Record<string, (e: any) => void> = {};
const invokes: { cmd: string; args: any; opts: any }[] = [];
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string, args: any, opts: any) => {
    invokes.push({ cmd, args, opts });
    if (cmd === "get_settings") return settings;
    if (cmd === "ocr_region")
      return { lines: [{ text: "mail a@b.co", words: [{ text: "mail", x: 2, y: 2, w: 30, h: 10 }, { text: "a@b.co", x: 40, y: 2, w: 50, h: 10 }] }], qr: [], language: "en-US", ocrError: null };
    return null;
  }),
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async (n: string, cb: any) => { handlers[n] = cb; return () => {}; }), emit: vi.fn(async () => {}) }));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "overlay-0", setTheme: async () => {} }) }));

const tick = async (ms = 30) => { flush(); await new Promise((r) => setTimeout(r, ms)); flush(); };
const ptr = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true }) as any);

describe("capture overlay (Solid 2 runtime)", () => {
  it("select -> markup tool -> finish sends a binary capture to the backend", async () => {
    (HTMLImageElement.prototype as any).decode = async () => {};
    Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", { get: () => 1024 });
    Object.defineProperty(HTMLImageElement.prototype, "naturalHeight", { get: () => 768 });
    (Element.prototype as any).setPointerCapture = () => {};
    // jsdom cannot decode the protocol image, so give drawImage a real canvas source
    const CtxProto: any = Object.getPrototypeOf(document.createElement("canvas").getContext("2d")!);
    const origDraw = CtxProto.drawImage;
    CtxProto.drawImage = function (src: any, ...a: any[]) {
      if (src instanceof HTMLImageElement) { const c = document.createElement("canvas"); c.width = 800; c.height = 600; return (origDraw as any).call(this, c, ...a); }
      return (origDraw as any).call(this, src, ...a);
    } as any;
    const errors: unknown[] = []; const oe = console.error; console.error = (...a) => errors.push(a);
    const { default: Overlay } = await import("../src/windows/Overlay");
    document.body.innerHTML = '<div id="root"></div>';
    const root = document.getElementById("root")!;
    const dispose = render(() => <Overlay />, root);
    await tick();
    expect(invokes.some((i) => i.cmd === "overlay_loaded")).toBe(true);

    handlers["capture-ready"]({ payload: { seq: 1, kind: "screenshot", monitor: { index: 0, x: 0, y: 0, w: 1024, h: 768, scale: 1, primary: true, name: "x" }, windows: [], settings, focus: true, monitorCount: 1 } });
    await tick(60);
    expect(invokes.some((i) => i.cmd === "overlay_ready")).toBe(true);

    const area = root.firstElementChild!;
    ptr(area, "pointerdown", 100, 100); await tick(5);
    ptr(area, "pointermove", 300, 220); await tick(5);
    ptr(area, "pointerup", 300, 220);
    await tick();
    expect(root.textContent).toContain("200 × 120"); // selection size label
    const bar = root.querySelector("button[title=\"Pen\"]")!.closest("[data-ui]")!;
    expect(bar).toBeTruthy();
    // choose the pen tool -> editing canvas appears over the selection
    (bar.querySelector('button[title="Pen"]') as HTMLButtonElement).click(); await tick();
    expect(root.querySelector("canvas")).toBeTruthy();
    // copy through the action bar
    (bar.querySelector('button[title^="Copy"]') as HTMLButtonElement).click(); await tick(150);
    const fin = invokes.find((i) => i.cmd === "finish_capture")!;
    expect(fin).toBeTruthy();
    expect(fin.args).toBeInstanceOf(Uint8Array);
    expect(fin.opts.headers["x-action"]).toBe("copy");
    // PNG signature
    expect(Array.from((fin.args as Uint8Array).slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
    dispose(); console.error = oe; CtxProto.drawImage = origDraw;
    expect(errors).toEqual([]);
  });
});
