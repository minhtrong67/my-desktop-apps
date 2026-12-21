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
    (Element.prototype as any).setPointerCapture = () => {};
    // jsdom's canvas backend rejects typed arrays from another realm: stub ImageData + putImageData
    (globalThis as any).ImageData = class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} };
    const CtxProto: any = Object.getPrototypeOf(document.createElement("canvas").getContext("2d")!);
    const origPut = CtxProto.putImageData;
    CtxProto.putImageData = function () {};
    const origGet = CtxProto.getImageData;
    CtxProto.getImageData = function (_x: number, _y: number, w: number, h: number) { return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; };
    // the frozen screen now arrives as raw RGBA through fetch (no image decoder involved)
    const fetchSpy = vi.fn(async () => ({ arrayBuffer: async () => new Uint8ClampedArray(1024 * 768 * 4).fill(200).buffer }));
    (globalThis as any).fetch = fetchSpy;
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
    // copy takes the raw RGBA fast path: 200 x 120 selection
    expect(fin.opts.headers["x-raw"]).toBe("1");
    expect([fin.opts.headers["x-w"], fin.opts.headers["x-h"]]).toEqual(["200", "120"]);
    expect((fin.args as Uint8Array).length).toBe(200 * 120 * 4);
    expect(String((fetchSpy.mock.calls[0] as any[])[0])).toContain("raw/0");
    dispose(); console.error = oe; CtxProto.putImageData = origPut; CtxProto.getImageData = origGet;
    expect(errors).toEqual([]);
  });
});
