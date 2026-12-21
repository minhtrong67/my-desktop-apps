// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

const sampleTask = {
  id: "t1", category: "image", source: "C:\\a.png", sourceName: "a.png", sourceFormat: "png", targetFormat: "webp", output: null, size: 2048,
  outputSize: null, progress: 42, stage: "Encoding", status: "processing", createdAt: 1, startedAt: 2, finishedAt: null, error: null, options: {}, outDir: null,
};
const caps = [
  { category: "image", available: true, inputs: ["png", "jpg"], outputs: [{ format: "webp", lossy: false, note: "Lossless WebP only" }, { format: "jpg", lossy: true, note: null }], requires: null, limitations: ["x"] },
  { category: "video", available: true, inputs: ["mp4"], outputs: [{ format: "mp4", lossy: true, note: null }], requires: "FFmpeg", limitations: [] },
  { category: "audio", available: true, inputs: ["mp3"], outputs: [{ format: "mp3", lossy: true, note: null }], requires: "FFmpeg", limitations: [] },
  { category: "data", available: true, inputs: ["json"], outputs: [{ format: "csv", lossy: false, note: null }, { format: "xml", lossy: false, note: null }], requires: null, limitations: [] },
  { category: "document", available: true, inputs: ["docx", "xlsx"], outputs: [{ format: "pdf", lossy: false, note: null }, { format: "csv", lossy: false, note: null }], matrix: { docx: ["pdf"], xlsx: ["pdf", "csv"] }, requires: "LibreOffice", limitations: [] },
];
const settings = {
  language: "en", theme: "dark", accent: "#0F6CBD", accentAuto: true, textSize: "medium", compact: false, animations: true,
  sidebarCollapsed: false, startMaximized: false, defaultOutDir: null, sameFolder: true, existingFiles: "rename", autoOpenFolder: false,
  maxConcurrent: 2, naming: "{name}", imageQuality: 85, videoCrf: 23, audioBitrate: 192, compressionLevel: 6, historyRetentionDays: 0, ffmpegPath: null, libreofficePath: null, componentsBannerDismissed: false,
};
const hist = [{ id: 1, category: "image", sourceName: "a.png", sourcePath: "C:\\a.png", outputName: "a.webp", outputPath: "C:\\a.webp", sourceFormat: "png", targetFormat: "webp", inputSize: 100, outputSize: 50, status: "completed", durationMs: 30, createdAt: 1700000000000, error: null, options: {} }];

vi.mock("./lib/tauri", () => {
  const ok = <T,>(v: T) => () => Promise.resolve(v);
  return {
    errorMessage: (e: unknown) => String(e),
    api: {
      getSettings: ok(settings), saveSettings: (s: unknown) => Promise.resolve(s), resetSettings: ok(settings), capabilities: ok(caps),
      ffmpegStatus: ok({ found: false, path: null, version: null, encoders: [] }), officeStatus: ok({ found: false, path: null, version: null }),
      componentsStatus: ok([{ id: "ffmpeg", installed: false, path: null, version: null, source: null, installable: true, removable: false, installing: false }, { id: "libreoffice", installed: false, path: null, version: null, source: null, installable: true, removable: false, installing: false }]),
      installComponent: ok(undefined), cancelInstall: ok(undefined), removeFfmpeg: ok(undefined), openComponentPage: ok(undefined), inspect: ok([{ path: "C:\\a.png", name: "a.png", ext: "png", size: 10, isDir: false, supported: true, reason: null, detail: "10×10" }, { path: "C:\\b.xyz", name: "b.xyz", ext: "xyz", size: 1, isDir: false, supported: false, reason: "Unsupported format .xyz", detail: null }]),
      metadata: ok([]), hashFile: ok("abc"), dirSize: ok({ files: 1, folders: 0, bytes: 1 }), findDuplicates: ok([]), enqueue: ok([sampleTask]),
      listTasks: ok([sampleTask, { ...sampleTask, id: "t2", status: "failed", error: "boom", progress: 0 }]), cancelTask: ok(undefined), cancelAll: ok(undefined),
      retryTasks: ok([]), removeFinished: ok([]), clearQueue: ok([]), historyList: ok(hist), historyDelete: ok(undefined), historyClear: ok(undefined),
      historyRetry: ok([]), stats: ok({ total: 3, succeeded: 2, failed: 1, savedBytes: 1234, byCategory: [["image", 2]], recent: hist }),
      presets: ok([{ id: 1, name: "Web", category: "image", target: "webp", options: { quality: 80 }, favorite: true, isDefault: true }]),
      savePreset: ok([]), deletePreset: ok([]), exportPresets: ok(1), importPresets: ok([]),
      storageInfo: ok({ dbPath: "C:\\db", dbBytes: 100, historyCount: 1, settingsPath: "C:\\s.json", version: "0.1.0" }), openPath: ok(undefined),
    },
    onTaskUpdate: () => Promise.resolve(() => {}),
    onComponentProgress: () => Promise.resolve(() => {}),
    onFilesDropped: () => Promise.resolve(() => {}),
    pickFiles: ok([]), pickFolder: ok(null), pickSavePath: ok(null), pickJson: ok(null),
    win: { minimize: ok(undefined), toggleMaximize: ok(undefined), close: ok(undefined), isMaximized: ok(false), onResized: () => Promise.resolve(() => {}) },
  };
});

const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

describe("UI smoke test", () => {
  it("renders every page without runtime errors", async () => {
    Object.defineProperty(window, "matchMedia", { value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }), configurable: true });
    const errors: unknown[] = [];
    const origError = console.error;
    console.error = (...a: unknown[]) => { errors.push(a); };
    window.addEventListener("error", (e) => errors.push(e.error));
    const root = document.createElement("div");
    root.id = "root";
    document.body.appendChild(root);

    const { render } = await import("@solidjs/web");
    const { Shell } = await import("./components/Shell");
    const { loadSettings } = await import("./stores/settings");
    const { initQueue } = await import("./stores/queue");
    const nav = await import("./stores/nav");
    await loadSettings();
    await initQueue();
    const { initComponents } = await import("./stores/components");
    await initComponents();
    render(() => <Shell />, root);
    for (let i = 0; i < 60 && !root.textContent?.includes("Welcome to Fluent Converter"); i++) await tick(50);
    expect(root.textContent).toContain("Welcome to Fluent Converter");
    expect(document.documentElement.dataset.theme).toBe("dark");

    const pages = ["all", "image", "video", "audio", "document", "data", "utilities", "queue", "history", "presets", "settings", "overview"] as const;
    for (const p of pages) {
      nav.setPage(p);
      for (let i = 0; i < 40 && !root.querySelector(`#page-${p}`); i++) await tick(50);
      expect(root.querySelector(`#page-${p}`), `page ${p} should render: ${root.textContent?.slice(0, 200)}`).not.toBeNull();
    }
    // converter interactions
    nav.go("image", ["C:\\a.png"]);
    await tick(150);
    expect(root.textContent).toContain("a.png");
    expect(root.textContent).toContain("Unsupported format .xyz");
    nav.setPage("queue");
    await tick(100);
    expect(root.textContent).toContain("boom");
    nav.setPage("utilities");
    await tick(100);
    nav.goComponents();
    for (let i = 0; i < 40 && !root.textContent?.includes("What you can convert"); i++) await tick(50);
    expect(root.textContent).toContain("What you can convert");
    expect(root.textContent).toContain("Without it");
    expect(root.textContent).toContain("Install FFmpeg");
    nav.setSettingsTab("about");
    for (let i = 0; i < 40 && !root.textContent?.includes("Claude Sonnet 5.5"); i++) await tick(50);
    expect(root.textContent).toContain("Claude Sonnet 5.5");
    expect(root.textContent).toContain("minhtrong67");
    nav.setPage("overview");
    for (let i = 0; i < 40 && !root.textContent?.includes("Unlock more converters"); i++) await tick(50);
    expect(root.textContent).toContain("Unlock more converters");
    console.error = origError;
    expect(errors, JSON.stringify(errors.map(String))).toEqual([]);
  });
});
