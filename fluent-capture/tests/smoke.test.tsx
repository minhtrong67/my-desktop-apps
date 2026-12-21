import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@solidjs/web";
import { flush } from "solid-js";

const settings = {
  theme: "system", language: "en", showTray: true, closeToTray: true, startWithWindows: false,
  shortcuts: [{ id: "screenshot", accel: "Win+Shift+S", enabled: true }, { id: "ocr", accel: "Win+Shift+T", enabled: true }],
  shortcutsPaused: false, defaultMode: "rectangle", quickMarkup: true, autoCopy: true, autoSave: false, saveDir: "C:\\Pics",
  format: "png", jpegQuality: 90, notifications: true, delay: 0, magnetic: true, ocrLanguage: "auto", ocrAutoCopy: true,
  ocrKeepBreaks: true, ocrDetectSensitive: true, recordingDir: "C:\\Vid",
};
const calls: string[] = [];
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string) => {
    calls.push(cmd);
    if (cmd === "get_settings" || cmd === "update_settings") return settings;
    if (cmd === "get_history") return [{ path: "C:\\a.png", name: "a.png", kind: "image", modified: Date.now(), size: 1234, width: 100, height: 50 }];
    if (cmd === "get_ocr_languages") return [{ tag: "en-US", name: "English" }];
    if (cmd === "get_cache_info") return { files: 0, bytes: 0 };
    return null;
  }),
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "main", setTheme: async () => {} }), LogicalSize: class {} }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));

const tick = async () => { flush(); await new Promise((r) => setTimeout(r, 30)); flush(); };

describe("Home window (Solid 2 runtime)", () => {
  beforeEach(() => { document.body.innerHTML = '<div id="root"></div>'; calls.length = 0; });

  it("renders home, navigates to history and settings without runtime errors", async () => {
    const errors: unknown[] = [];
    const orig = console.error; console.error = (...a) => { errors.push(a); };
    const { default: Home } = await import("../src/windows/Home");
    const root = document.getElementById("root")!;
    const dispose = render(() => <Home />, root);
    await tick();
    expect(root.textContent).toContain("Fluent Capture");
    expect(root.textContent).toContain("Screenshot");
    expect(root.textContent).toContain("Win");
    const navs = [...root.querySelectorAll<HTMLButtonElement>(".nav-item")];
    navs[1].click(); await tick();
    expect(root.textContent).toContain("a.png");
    navs[navs.length - 1].click(); await tick();
    expect(root.textContent).toContain("Pause all shortcuts");
    expect(root.textContent).toContain("C:\\Pics");
    // toggle a switch -> update_settings
    const sw = root.querySelector<HTMLInputElement>(".switch input")!;
    sw.click(); await tick();
    expect(calls).toContain("update_settings");
    dispose();
    console.error = orig;
    expect(errors).toEqual([]);
  });

  it("history card shows few actions and a ... menu with the rest", async () => {
    const errors: unknown[] = [];
    const orig = console.error; console.error = (...a) => { errors.push(a); };
    const { default: HistoryPage } = await import("../src/pages/HistoryPage");
    const root = document.getElementById("root")!;
    const dispose = render(() => <HistoryPage />, root);
    await tick();
    const card = root.querySelector(".hist-card")!;
    expect(card.querySelectorAll("button.icon-btn").length).toBe(3); // open, copy, more
    (card.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement).click(); await tick();
    const items = [...document.body.querySelectorAll('.menu [role="menuitem"]')].map((b) => b.textContent);
    expect(items).toEqual(["Open in editor", "Show in folder", "Save as…", "Delete"]);
    (document.body.querySelector(".menu button.danger") as HTMLButtonElement).click(); await tick();
    expect(document.body.querySelector(".menu")).toBeNull(); // menu closes
    expect(root.textContent).toContain("Move to the Recycle Bin?");
    dispose(); console.error = orig;
    expect(errors).toEqual([]);
  });
});
