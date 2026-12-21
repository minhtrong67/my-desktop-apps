import { For, Show, createMemo, createSignal, onSettled } from "solid-js";
import { emit, listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, capUrl, errMsg, sendBytes, type OcrOutput, type ReadyPayload, type WinInfo } from "../lib/ipc";
import { useAppChrome } from "../lib/app";
import { Markup, canvasFromImage, type Style, type Tool } from "../features/markup/engine";
import { StyleRow, ToolButtons } from "../features/markup/ToolStrip";
import { findSensitive, joinText, type Sensitive } from "../features/ocr-utils";

type Phase = "inactive" | "select" | "adjust" | "edit" | "ocr" | "color";
type Mode = "rectangle" | "window" | "screen" | "freeform";
interface Rect { x: number; y: number; w: number; h: number }
type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
const HANDLES: HandleId[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const CURSORS: Record<HandleId, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" };
const SNAP = 8;

const norm = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
});
const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

export default function Overlay() {
  useAppChrome(false);
  const label = getCurrentWindow().label;
  let shot!: HTMLCanvasElement; // the frozen screen, painted from raw RGBA (no image decoder)
  let mag!: HTMLCanvasElement;
  let pixels: Uint8ClampedArray<ArrayBuffer> | null = null;

  const [ctx, setCtx] = createSignal<ReadyPayload | null>(null);
  const [wins, setWins] = createSignal<WinInfo[]>([]);
  const [ready, setReady] = createSignal(false);
  const [phase, setPhase] = createSignal<Phase>("inactive");
  const [mode, setMode] = createSignal<Mode>("rectangle");
  const [sel, setSel] = createSignal<Rect | null>(null);
  const [hoverWin, setHoverWin] = createSignal<(Rect & { title: string }) | null>(null);
  const [path, setPath] = createSignal<number[]>([]);
  const [cur, setCur] = createSignal({ x: 0, y: 0 });
  const [dragging, setDragging] = createSignal(false);
  const [note, setNote] = createSignal("");
  const [tool, setToolSig] = createSignal<Tool>("pen");
  const [style, setStyleSig] = createSignal<Style>({ color: "#ff3b30", width: 4, opacity: 1 });
  const [rev, setRev] = createSignal(0);
  const [textEdit, setTextEdit] = createSignal<{ id: number; x: number; y: number; size: number; color: string; value: string } | null>(null);
  const [ocr, setOcr] = createSignal<OcrOutput | null>(null);
  const [ocrBusy, setOcrBusy] = createSignal(false);
  const [pickedWords, setPickedWords] = createSignal<number[]>([]);
  const [color, setColor] = createSignal({ r: 0, g: 0, b: 0 });
  let markup = null as Markup | null;
  let drag: { kind: "new" | "move" | "resize"; h?: HandleId; start: { x: number; y: number }; orig: Rect } | null = null;
  const bump = () => setRev((r) => r + 1);

  const W = () => window.innerWidth;
  const H = () => window.innerHeight;
  const k = () => (shot?.width || W()) / W(); // physical px per CSS px
  const monitor = () => ctx()!.monitor;

  const flash = (m: string, ms = 1800) => { setNote(m); setTimeout(() => setNote((n) => (n === m ? "" : n)), ms); };

  // ------------------------------------------------------------ lifecycle
  const reset = () => {
    setReady(false); setPhase("inactive"); setSel(null); setHoverWin(null); setPath([]); setDragging(false);
    setTextEdit(null); setOcr(null); setOcrBusy(false); setPickedWords([]); setNote("");
    markup = null; pixels = null; drag = null; setWins([]);
    if (shot) { shot.width = 1; shot.height = 1; } // release the frozen screen
    bump();
  };

  const onReady = async (p: ReadyPayload) => {
    reset();
    setCtx(p);
    setMode(p.kind === "screenshot" ? p.settings.defaultMode : "rectangle");
    try {
      const buf = await (await fetch(capUrl(`raw/${p.monitor.index}?v=${p.seq}`))).arrayBuffer();
      shot.width = p.monitor.w; shot.height = p.monitor.h;
      pixels = new Uint8ClampedArray(buf);
      shot.getContext("2d")!.putImageData(new ImageData(pixels, p.monitor.w, p.monitor.h), 0, 0);
    } catch (e) { flash(errMsg(e), 3000); return; }
    setPhase(p.kind === "color" ? "color" : "select");
    setReady(true);
    await api.overlayReady(label, p.focus);
  };

  const close = () => { void api.overlayClose(); };

  onSettled(() => {
    const unsubs: (() => void)[] = [];
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", key);
    void (async () => {
      unsubs.push(await listen<ReadyPayload>("capture-ready", (e) => void onReady(e.payload)));
      unsubs.push(await listen("capture-reset", reset));
      unsubs.push(await listen<WinInfo[]>("capture-windows", (e) => setWins(e.payload)));
      unsubs.push(await listen<string>("overlay-claim", (e) => { if (e.payload !== label && phase() === "select") setPhase("inactive"); }));
      await api.overlayLoaded(label);
    })();
    return () => { window.removeEventListener("keydown", key); unsubs.forEach((u) => u()); };
  });

  // ------------------------------------------------------------ geometry helpers
  const winRects = createMemo(() => {
    const c = ctx();
    if (!c) return [];
    const kk = k();
    return wins().map((w) => ({ x: (w.x - c.monitor.x) / kk, y: (w.y - c.monitor.y) / kk, w: w.w / kk, h: w.h / kk, title: w.title }));
  });
  const snapEdges = createMemo(() => {
    const xs: number[] = [], ys: number[] = [];
    for (const r of winRects()) { xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
    return { xs, ys };
  });
  const snap = (v: number, edges: number[]) => {
    if (!ctx()?.settings.magnetic) return v;
    let best = v, d = SNAP;
    for (const e of edges) if (Math.abs(e - v) < d) { d = Math.abs(e - v); best = e; }
    return best;
  };
  const clampPt = (x: number, y: number) => ({ x: Math.max(0, Math.min(W(), x)), y: Math.max(0, Math.min(H(), y)) });
  const phys = (r: Rect) => {
    const kk = k();
    const x = Math.max(0, Math.round(r.x * kk)), y = Math.max(0, Math.round(r.y * kk));
    return { x, y, w: Math.max(1, Math.min(shot.width - x, Math.round(r.w * kk))), h: Math.max(1, Math.min(shot.height - y, Math.round(r.h * kk))) };
  };

  const drawMagnifier = (x: number, y: number) => {
    if (!mag || !shot.width) return;
    const g = mag.getContext("2d")!, kk = k();
    const px = Math.round(x * kk), py = Math.round(y * kk), n = 15, half = 7;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, mag.width, mag.height);
    g.drawImage(shot, px - half, py - half, n, n, 0, 0, mag.width, mag.height);
    const cell = mag.width / n;
    g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2;
    g.strokeRect(half * cell, half * cell, cell, cell);
    g.strokeStyle = "rgba(0,0,0,.8)"; g.lineWidth = 1;
    g.strokeRect(half * cell - 1, half * cell - 1, cell + 2, cell + 2);
  };

  const pixelAt = (x: number, y: number) => {
    if (!pixels) return { r: 0, g: 0, b: 0 };
    const kk = k();
    const px = Math.min(shot.width - 1, Math.floor(x * kk)), py = Math.min(shot.height - 1, Math.floor(y * kk));
    const i = (py * shot.width + px) * 4;
    return { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] };
  };

  // ------------------------------------------------------------ pointer: selection
  const claim = () => void emit("overlay-claim", label);

  const commitSelection = () => {
    const c = ctx()!;
    setDragging(false);
    const s = sel();
    if (!s || s.w < 4 || s.h < 4) { setSel(null); setPath([]); return; }
    if (c.kind === "ocr") { void runOcr(); return; }
    if (!c.settings.quickMarkup) { void finish("auto"); return; }
    setPhase("adjust");
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !ready()) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-ui]")) return; // toolbars handle themselves
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = clampPt(e.clientX, e.clientY);
    const ph = phase();

    if (ph === "color") { void pickColor(e); return; }
    if (ph === "inactive") return;
    if (ph === "edit" || ph === "ocr") return;

    if (ph === "adjust") {
      const h = target.dataset.h as HandleId | undefined;
      if (h) { drag = { kind: "resize", h, start: p, orig: { ...sel()! } }; setDragging(true); return; }
      const s = sel()!;
      if (p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h) { drag = { kind: "move", start: p, orig: { ...s } }; return; }
      if (mode() === "rectangle") { claim(); drag = { kind: "new", start: p, orig: { x: p.x, y: p.y, w: 0, h: 0 } }; setSel({ x: p.x, y: p.y, w: 0, h: 0 }); setPhase("select"); setDragging(true); }
      return;
    }

    // phase === "select"
    claim();
    const m = mode();
    if (m === "rectangle" || ctx()!.kind === "ocr") {
      const q = { x: snap(p.x, snapEdges().xs), y: snap(p.y, snapEdges().ys) };
      drag = { kind: "new", start: q, orig: { x: q.x, y: q.y, w: 0, h: 0 } };
      setSel({ x: q.x, y: q.y, w: 0, h: 0 });
      setDragging(true);
    } else if (m === "window") {
      const w = hoverWin();
      if (w) { setSel({ x: Math.max(0, w.x), y: Math.max(0, w.y), w: Math.min(W(), w.x + w.w) - Math.max(0, w.x), h: Math.min(H(), w.y + w.h) - Math.max(0, w.y) }); commitSelection(); }
    } else if (m === "screen") {
      setSel({ x: 0, y: 0, w: W(), h: H() });
      commitSelection();
    } else if (m === "freeform") {
      setPath([p.x, p.y]);
      setSel(null);
      setDragging(true);
    }
  };

  const onMove = (e: PointerEvent) => {
    const p = clampPt(e.clientX, e.clientY);
    setCur(p);
    if (!ready()) return;
    const ph = phase();
    if (ph === "color") { setColor(pixelAt(p.x, p.y)); drawMagnifier(p.x, p.y); return; }
    if (ph === "select" && !dragging()) {
      if (mode() === "window" && ctx()!.kind === "screenshot") {
        const w = winRects().find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
        setHoverWin(w ?? null);
      }
      return;
    }
    if (!dragging() && !drag) return;
    drawMagnifier(p.x, p.y);

    if (mode() === "freeform" && ph === "select" && path().length && !drag) { setPath((a) => [...a, p.x, p.y]); return; }
    if (!drag) return;
    const o = drag.orig;
    if (drag.kind === "new") {
      setSel(norm(drag.start, { x: snap(p.x, snapEdges().xs), y: snap(p.y, snapEdges().ys) }));
    } else if (drag.kind === "move") {
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      setSel({ ...o, x: Math.max(0, Math.min(W() - o.w, o.x + dx)), y: Math.max(0, Math.min(H() - o.h, o.y + dy)) });
    } else if (drag.kind === "resize") {
      let { x, y } = o, x2 = o.x + o.w, y2 = o.y + o.h;
      const h = drag.h!;
      if (h.includes("w")) x = snap(p.x, snapEdges().xs);
      if (h.includes("e")) x2 = snap(p.x, snapEdges().xs);
      if (h.includes("n")) y = snap(p.y, snapEdges().ys);
      if (h.includes("s")) y2 = snap(p.y, snapEdges().ys);
      setSel(norm({ x, y }, { x: x2, y: y2 }));
    }
  };

  const onUp = () => {
    const ph = phase();
    if (ph === "color") return;
    if (mode() === "freeform" && ph === "select" && path().length) {
      const pts = path();
      const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2 === 1);
      const r = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      setSel(r);
      commitSelection();
      return;
    }
    const wasNew = drag?.kind === "new";
    drag = null;
    setDragging(false);
    if (wasNew) commitSelection();
  };

  // ------------------------------------------------------------ keyboard
  const onKey = (e: KeyboardEvent) => {
    if (!ready()) return;
    if ((e.target as HTMLElement)?.tagName === "TEXTAREA") {
      if (e.key === "Escape") { e.preventDefault(); commitText(); }
      return;
    }
    const ph = phase();
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (ph === "adjust" || ph === "edit") {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "c") { e.preventDefault(); void finish("copy"); return; }
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); void finish("save"); return; }
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); markup?.undo(); bump(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); markup?.redo(); bump(); return; }
      if (e.key === "Enter") { e.preventDefault(); void finish("auto"); return; }
      if ((e.key === "Delete" || e.key === "Backspace") && markup?.selected != null) { markup.deleteSelected(); bump(); return; }
      const s = sel();
      if (ph === "adjust" && s && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1 / k();
        const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (mod) setSel({ ...s, w: Math.max(2, Math.min(W() - s.x, s.w + dx * step)), h: Math.max(2, Math.min(H() - s.y, s.h + dy * step)) });
        else setSel({ ...s, x: Math.max(0, Math.min(W() - s.w, s.x + dx * step)), y: Math.max(0, Math.min(H() - s.h, s.y + dy * step)) });
      }
    }
  };

  // ------------------------------------------------------------ image + markup
  const baseCanvas = () => {
    const r = phys(sel()!);
    const c = canvasFromImage(shot, r.x, r.y, r.w, r.h);
    if (mode() === "freeform" && path().length > 4 && ctx()!.kind !== "ocr") {
      const kk = k(), s = sel()!;
      const out = document.createElement("canvas");
      out.width = c.width; out.height = c.height;
      const g = out.getContext("2d")!;
      g.beginPath();
      const pts = path();
      for (let i = 0; i < pts.length; i += 2) {
        const x = (pts[i] - s.x) * kk, y = (pts[i + 1] - s.y) * kk;
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.closePath();
      g.clip();
      g.drawImage(c, 0, 0);
      return out;
    }
    return c;
  };

  const ensureMarkup = () => {
    if (markup) return markup;
    const m = new Markup(baseCanvas());
    m.tool = tool(); m.style = { ...style() };
    m.onChange = bump;
    m.onEditText = (a) => {
      if (!a) return setTextEdit(null);
      const sc = m.canvas.width / sel()!.w;
      setTextEdit({ id: a.id, x: sel()!.x + a.x1 / sc, y: sel()!.y + a.y1 / sc, size: a.size / sc, color: a.color, value: a.text });
    };
    markup = m;
    return m;
  };
  const commitText = () => {
    const te = textEdit();
    if (!te || !markup) return;
    const a = markup.anns.find((q) => q.id === te.id);
    setTextEdit(null);
    if (a) markup.setText(a, te.value);
    bump();
  };

  const chooseTool = (x: Tool) => {
    setToolSig(x);
    const m = ensureMarkup();
    m.tool = x;
    if (phase() === "adjust") { setPhase("edit"); }
    bump();
  };
  const changeStyle = (p: Partial<Style>) => {
    setStyleSig((s) => ({ ...s, ...p }));
    const m = ensureMarkup();
    m.applyStyle(p);
    bump();
  };

  const cvDown = (e: PointerEvent) => {
    if (e.button !== 0 || !markup) return;
    commitText();
    const c = markup.canvas, r = c.getBoundingClientRect(), sc = c.width / r.width;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    markup.pointerDown((e.clientX - r.left) * sc, (e.clientY - r.top) * sc, sc, e.detail);
    markup.render(); bump();
  };
  const cvMove = (e: PointerEvent) => {
    if (!markup) return;
    const c = markup.canvas, r = c.getBoundingClientRect(), sc = c.width / r.width;
    markup.pointerMove((e.clientX - r.left) * sc, (e.clientY - r.top) * sc, sc);
  };
  const cvUp = () => { markup?.pointerUp(); bump(); };

  const exportBlob = async () => {
    const s = ctx()!.settings;
    const m = markup ?? new Markup(baseCanvas());
    return m.toBlob(s.format === "jpeg" ? "image/jpeg" : "image/png", s.jpegQuality / 100);
  };

  async function finish(action: "auto" | "copy" | "save" | "pin" | "editor") {
    if (!sel()) return;
    try {
      commitText();
      const c = ctx()!, kk = k(), r = sel()!;
      const s = c.settings;
      const plainCopy = action === "copy" || (action === "auto" && !s.autoSave);
      if (plainCopy) {
        // raw RGBA straight to the clipboard: no PNG encode, no PNG decode
        const m = markup ?? new Markup(baseCanvas());
        const data = m.toImageData();
        await invoke("finish_capture", new Uint8Array(data.data.buffer), { headers: { "x-action": "copy", "x-raw": "1", "x-w": String(data.width), "x-h": String(data.height) } });
        return;
      }
      const blob = await exportBlob();
      await sendBytes("finish_capture", blob, {
        "x-action": action, "x-format": c.settings.format,
        "x-px": String(Math.round(c.monitor.x + r.x * kk)), "x-py": String(Math.round(c.monitor.y + r.y * kk)),
      });
    } catch (e) { flash(errMsg(e), 4000); }
  }

  // ------------------------------------------------------------ OCR
  const [sens, setSens] = createSignal<Sensitive[]>([]);
  async function runOcr() {
    const r = phys(sel()!);
    setPhase("ocr"); setOcrBusy(true); setOcr(null); setPickedWords([]); setSens([]);
    try {
      const out = await api.ocrRegion({ monitor: monitor().index, ...r });
      setOcr(out);
      const s = ctx()!.settings;
      if (s.ocrDetectSensitive) setSens(findSensitive(out.lines));
      if (out.lines.length && s.ocrAutoCopy) {
        await api.copyText(joinText(out.lines, s.ocrKeepBreaks));
        flash(t("Copied"));
      }
    } catch (e) { flash(errMsg(e), 4000); }
    setOcrBusy(false);
  }
  const allWords = createMemo(() => ocr()?.lines.flatMap((l) => l.words) ?? []);
  const copyText = async (txt: string) => { try { await api.copyText(txt); flash(t("Copied")); } catch (e) { flash(errMsg(e), 4000); } };
  const redactSensitive = () => {
    const m = ensureMarkup();
    const pad = 3;
    m.addRedactBoxes(sens().map((s) => ({ x: s.box.x - pad, y: s.box.y - pad, w: s.box.w + pad * 2, h: s.box.h + pad * 2 })));
    m.tool = "select"; setToolSig("select");
    setPhase("edit"); bump();
  };

  // ------------------------------------------------------------ colour picker
  async function pickColor(e: PointerEvent) {
    const c = pixelAt(e.clientX, e.clientY);
    const txt = e.ctrlKey ? `rgb(${c.r}, ${c.g}, ${c.b})` : hex(c.r, c.g, c.b);
    try { await api.copyText(txt); } catch (err) { flash(errMsg(err), 3000); return; }
    if (e.shiftKey) flash(`${t("Copied")} ${txt}`); else close();
  }

  // ------------------------------------------------------------ layout helpers
  const barStyle = createMemo(() => {
    rev();
    const s = sel();
    if (!s) return {};
    const bw = Math.min(W() - 16, 860), bh = 96;
    const below = s.y + s.h + 10 + bh < H();
    const top = below ? s.y + s.h + 10 : s.y - bh - 10 > 0 ? s.y - bh - 10 : Math.max(8, s.y + s.h - bh - 10);
    const left = Math.max(8, Math.min(W() - bw - 8, s.x + s.w / 2 - bw / 2));
    return { left: `${left}px`, top: `${top}px`, width: `${bw}px` };
  });
  const panelStyle = createMemo(() => {
    const s = sel();
    if (!s) return {};
    const pw = 360, ph = 340;
    const right = s.x + s.w + 12 + pw < W();
    const left = right ? s.x + s.w + 12 : s.x - pw - 12 > 0 ? s.x - pw - 12 : Math.max(8, W() - pw - 12);
    const top = Math.max(8, Math.min(H() - ph - 8, s.y));
    return { left: `${left}px`, top: `${top}px`, width: `${pw}px` };
  });
  const magStyle = createMemo(() => {
    const c = cur(), size = 128;
    const left = c.x + 24 + size + 8 > W() ? c.x - 24 - size : c.x + 24;
    const top = c.y + 24 + size + 56 > H() ? c.y - 24 - size - 56 : c.y + 24;
    return { left: `${left}px`, top: `${top}px` };
  });
  const showMag = () => ready() && ((phase() === "color") || (dragging() && phase() !== "ocr"));
  const sizeLabel = () => { const s = sel(); if (!s) return ""; const r = phys(s); return `${r.w} × ${r.h}`; };
  const showHandles = () => phase() === "adjust" || (phase() === "select" && dragging() && mode() !== "freeform");
  const modeBtn = (m: Mode, icon: "rect" | "window" | "screen" | "lasso", text: string) => (
    <button class={["icon-btn", { active: mode() === m }]} title={t(text)} aria-label={t(text)} onClick={() => { setMode(m); setHoverWin(null); setSel(null); setPath([]); }}
      style={{ width: "auto", padding: "0 10px", gap: "6px", display: "inline-flex", "align-items": "center" }}>
      <Icon n={icon} size={16} /><span class="text-[12px]">{t(text)}</span>
    </button>
  );

  return (
    <div class="fixed inset-0 overflow-hidden" style={{ background: "#000", cursor: phase() === "color" ? "crosshair" : phase() === "select" ? "crosshair" : "default", "touch-action": "none" }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onContextMenu={(e) => { e.preventDefault(); if (phase() === "adjust" || phase() === "select") close(); }}>
      <canvas ref={shot} class="absolute inset-0 w-full h-full" style={{ visibility: ready() ? "visible" : "hidden" }} />

      <Show when={ready()}>
        {/* dimming */}
        <Show when={!sel() || phase() === "inactive"}>
          <div class="absolute inset-0 pointer-events-none" style={{ background: phase() === "inactive" ? "rgba(0,0,0,.6)" : phase() === "color" ? "transparent" : "rgba(0,0,0,.35)" }} />
        </Show>
        <Show when={mode() === "freeform" && ctx()!.kind === "screenshot" && path().length > 1}>
          <svg class="absolute inset-0 pointer-events-none" width={W()} height={H()}>
            <path fill-rule="evenodd" fill="rgba(0,0,0,.45)" d={`M0 0H${W()}V${H()}H0Z M${path().map((v, i) => (i % 2 === 0 ? (i === 0 ? "" : "L") + v : " " + v + " ")).join("")}Z`} />
            <polyline fill="none" stroke="var(--accent)" stroke-width="2" points={path().map((v, i) => (i % 2 === 0 ? v + "," : v + " ")).join("")} />
          </svg>
        </Show>

        {/* window / screen hover */}
        <Show when={phase() === "select" && !dragging() && mode() === "window" && hoverWin()}>
          {(w) => (
            <div class="absolute pointer-events-none" style={{ left: `${w().x}px`, top: `${w().y}px`, width: `${w().w}px`, height: `${w().h}px`, background: "rgba(15,108,189,.22)", border: "2px solid var(--accent)" }}>
              <div class="absolute left-0 -top-7 px-2 py-0.5 rounded text-[12px] text-white bg-black/70 whitespace-nowrap max-w-[60vw] truncate">{w().title} · {Math.round(w().w * k())} × {Math.round(w().h * k())}</div>
            </div>
          )}
        </Show>
        <Show when={phase() === "select" && mode() === "screen"}>
          <div class="absolute inset-0 pointer-events-none" style={{ border: "3px solid var(--accent)", background: "rgba(15,108,189,.14)" }} />
        </Show>

        {/* selection */}
        <Show when={sel() && mode() !== "freeform" ? sel() : null}>
          {(s) => (
            <div class="absolute pointer-events-none" style={{ left: `${s().x}px`, top: `${s().y}px`, width: `${s().w}px`, height: `${s().h}px`, "box-shadow": "0 0 0 9999px rgba(0,0,0,.45)", outline: "1.5px solid var(--accent)", "outline-offset": "0px" }}>
              <div class="absolute left-0 px-1.5 py-0.5 rounded text-[11px] text-white bg-black/70 whitespace-nowrap" style={{ top: s().y > 26 ? "-24px" : "4px" }}>{sizeLabel()}</div>
            </div>
          )}
        </Show>
        <Show when={showHandles() && sel()}>
          <For each={HANDLES}>
            {(h) => {
              const pos = () => {
                const s = sel()!;
                const x = h.includes("w") ? s.x : h.includes("e") ? s.x + s.w : s.x + s.w / 2;
                const y = h.includes("n") ? s.y : h.includes("s") ? s.y + s.h : s.y + s.h / 2;
                return { left: `${x - 6}px`, top: `${y - 6}px` };
              };
              return <div data-h={h} class="absolute w-3 h-3 rounded-full" style={{ ...pos(), background: "#fff", border: "2px solid var(--accent)", cursor: CURSORS[h] }} />;
            }}
          </For>
        </Show>
        <Show when={phase() === "adjust" && sel()}>
          <div class="absolute" style={{ left: `${sel()!.x}px`, top: `${sel()!.y}px`, width: `${sel()!.w}px`, height: `${sel()!.h}px`, cursor: "move" }} onDblClick={() => void finish("auto")} />
        </Show>

        {/* markup canvas */}
        <Show when={(phase() === "edit") && sel()}>
          <div class="absolute" data-ui style={{ left: `${sel()!.x}px`, top: `${sel()!.y}px`, width: `${sel()!.w}px`, height: `${sel()!.h}px`, cursor: tool() === "select" ? "default" : "crosshair" }}
            onPointerDown={cvDown} onPointerMove={cvMove} onPointerUp={cvUp}
            ref={(el) => { const c = ensureMarkup().canvas; c.style.cssText = "width:100%;height:100%;display:block"; el.appendChild(c); }} />
        </Show>
        <Show when={textEdit()}>
          {(te) => (
            <textarea data-ui class="absolute selectable" autofocus value={te().value}
              ref={(el) => setTimeout(() => el.focus(), 0)}
              onInput={(e) => setTextEdit({ ...te(), value: e.currentTarget.value })}
              onBlur={commitText}
              style={{ left: `${te().x}px`, top: `${te().y}px`, "font-size": `${te().size}px`, color: te().color, "min-width": "80px", "min-height": `${te().size * 1.3}px`, background: "rgba(255,255,255,.12)", border: "1px dashed var(--accent)", outline: "none", resize: "both", "line-height": "1.25", "font-family": "Segoe UI, system-ui, sans-serif", padding: "0" }} />
          )}
        </Show>

        {/* OCR word boxes */}
        <Show when={phase() === "ocr" && ocr() && sel()}>
          <For each={allWords()}>
            {(w, i) => (
              <div data-ui class="absolute" onClick={() => setPickedWords((p) => (p.includes(i()) ? p.filter((x) => x !== i()) : [...p, i()]))}
                title={w.text}
                style={{ left: `${sel()!.x + w.x / k()}px`, top: `${sel()!.y + w.y / k()}px`, width: `${w.w / k()}px`, height: `${w.h / k()}px`, cursor: "pointer",
                  border: "1px solid color-mix(in srgb, var(--accent) 80%, transparent)", background: pickedWords().includes(i()) ? "color-mix(in srgb, var(--accent) 45%, transparent)" : "color-mix(in srgb, var(--accent) 12%, transparent)", "border-radius": "2px" }} />
            )}
          </For>
        </Show>

        {/* magnifier */}
        <div class="absolute pointer-events-none flex flex-col items-center gap-1" style={{ ...magStyle(), display: showMag() ? "flex" : "none" }}>
          <canvas ref={mag} width="128" height="128" class="rounded-md" style={{ border: "2px solid #fff", "box-shadow": "0 2px 10px rgba(0,0,0,.5)", width: "128px", height: "128px", "image-rendering": "pixelated" }} />
          <div class="px-2 py-0.5 rounded text-[11px] text-white bg-black/75 whitespace-nowrap">
            <Show when={phase() === "color"} fallback={<>{Math.round(cur().x * k())}, {Math.round(cur().y * k())}{sel() ? ` · ${sizeLabel()}` : ""}</>}>
              {hex(color().r, color().g, color().b)} · rgb({color().r}, {color().g}, {color().b})
            </Show>
          </div>
        </div>

        {/* top bar: modes */}
        <Show when={ctx()!.focus && (phase() === "select" || phase() === "adjust") && !dragging()}>
          <div data-ui class="acrylic pop-in absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-1 p-1">
            <Show when={ctx()!.kind === "screenshot"} fallback={<span class="px-3 text-[13px]">{ctx()!.kind === "ocr" ? t("Text extractor") : t("Color picker")}</span>}>
              {modeBtn("rectangle", "rect", "Rectangle")}
              {modeBtn("window", "window", "Window")}
              {modeBtn("screen", "screen", "Full screen")}
              {modeBtn("freeform", "lasso", "Freeform")}
            </Show>
            <div class="tool-sep" />
            <button class="icon-btn" title={`${t("Close")} (Esc)`} onClick={close}><Icon n="close" size={17} /></button>
          </div>
        </Show>

        {/* action bar */}
        <Show when={(phase() === "adjust" || phase() === "edit") && sel() && !dragging() && ctx()!.kind !== "color"}>
          <div data-ui class="acrylic pop-in absolute p-1" style={barStyle()}>
            {(() => { rev(); return null; })()}
            <div class="flex items-center gap-0.5 flex-wrap">
              <ToolButtons tool={phase() === "edit" ? tool() : ("" as Tool)} onTool={chooseTool} style={style()} onStyle={changeStyle}
                canUndo={(rev(), markup?.canUndo ?? false)} canRedo={(rev(), markup?.canRedo ?? false)}
                onUndo={() => { markup?.undo(); bump(); }} onRedo={() => { markup?.redo(); bump(); }} onClear={() => { markup?.clear(); bump(); }} />
              <div class="tool-sep" />
              <button class="icon-btn" title={t("Extract text")} onClick={() => { markup = null; void runOcr(); }}><Icon n="scanText" size={17} /></button>
              <button class="icon-btn" title={`${t("Record")} — ${t("Not available in this build yet")}`} disabled><Icon n="video" size={17} /></button>
              <div class="tool-sep" />
              <button class="icon-btn" title={`${t("Copy")} (Ctrl+C)`} onClick={() => void finish("copy")}><Icon n="copy" size={17} /></button>
              <button class="icon-btn" title={`${t("Save")} (Ctrl+S)`} onClick={() => void finish("save")}><Icon n="save" size={17} /></button>
              <button class="icon-btn" title={t("Pin")} onClick={() => void finish("pin")}><Icon n="pin" size={17} /></button>
              <button class="icon-btn" title={t("Open in editor")} onClick={() => void finish("editor")}><Icon n="edit" size={17} /></button>
              <div class="tool-sep" />
              <button class="icon-btn" title={t("Reselect")} onClick={() => { markup = null; setSel(null); setPath([]); setPhase("select"); }}><Icon n="crop" size={17} /></button>
              <button class="icon-btn" title={`${t("Discard")} (Esc)`} onClick={close}><Icon n="close" size={17} /></button>
            </div>
            <Show when={phase() === "edit"}><StyleRow tool={tool()} onTool={chooseTool} style={style()} onStyle={changeStyle} canUndo={false} canRedo={false} onUndo={() => {}} onRedo={() => {}} onClear={() => {}} /></Show>
          </div>
        </Show>

        {/* OCR panel */}
        <Show when={phase() === "ocr" && sel()}>
          <div data-ui class="acrylic absolute p-3 flex flex-col gap-2" style={{ ...panelStyle(), "max-height": "70vh" }}>
            <div class="flex items-center">
              <div class="font-semibold flex-1">{t("Text extractor")}</div>
              <button class="icon-btn" title={t("Reselect")} onClick={() => { setOcr(null); setSel(null); setPhase("select"); }}><Icon n="crop" size={16} /></button>
              <button class="icon-btn" title={t("Close")} onClick={close}><Icon n="close" size={16} /></button>
            </div>
            <Show when={!ocrBusy()} fallback={<div class="subtitle py-6 text-center">{t("Recognizing text…")}</div>}>
              <Show when={ocr()?.ocrError}><div class="text-[12px]" style={{ color: "var(--danger)" }}>{ocr()!.ocrError}</div></Show>
              <Show when={ocr() && !ocr()!.ocrError && !ocr()!.lines.length && !ocr()!.qr.length}><div class="subtitle">{t("No text found")}</div></Show>
              <Show when={ocr()?.lines.length}>
                <div class="selectable overflow-y-auto text-[13px] whitespace-pre-wrap p-2 rounded" style={{ "max-height": "200px", background: "var(--hover)" }}>{joinText(ocr()!.lines, true)}</div>
                <div class="flex flex-wrap gap-2">
                  <button class="btn btn-primary" onClick={() => void copyText(joinText(ocr()!.lines, true))}>{t("Copy all")}</button>
                  <button class="btn" onClick={() => void copyText(joinText(ocr()!.lines, false))}>{t("Copy without line breaks")}</button>
                  <Show when={pickedWords().length}>
                    <button class="btn" onClick={() => void copyText(pickedWords().sort((a, b) => a - b).map((i) => allWords()[i].text).join(" "))}>{t("Copy selected")}</button>
                  </Show>
                </div>
              </Show>
              <Show when={ocr()?.qr.length}>
                <div class="text-[12px] font-semibold mt-1">{t("QR code")}</div>
                <For each={ocr()!.qr}>
                  {(q) => (
                    <div class="flex items-center gap-2">
                      <div class="selectable flex-1 text-[12px] break-all p-1.5 rounded" style={{ background: "var(--hover)" }}>{q}</div>
                      <button class="icon-btn" title={t("Copy")} onClick={() => void copyText(q)}><Icon n="copy" size={16} /></button>
                    </div>
                  )}
                </For>
              </Show>
              <Show when={ctx()!.settings.ocrDetectSensitive && ocr()?.lines.length}>
                <div class="text-[12px] font-semibold mt-1">{t("Sensitive information")}</div>
                <Show when={sens().length} fallback={<div class="subtitle">{t("Nothing sensitive found")}</div>}>
                  <For each={sens()}>{(s) => <div class="text-[12px] selectable"><span class="badge mr-1">{s.kind}</span>{s.text}</div>}</For>
                  <button class="btn" onClick={redactSensitive}><Icon n="redact" size={16} />{t("Redact sensitive information")}</button>
                </Show>
              </Show>
            </Show>
          </div>
        </Show>

        <Show when={phase() === "color"}>
          <div class="absolute left-1/2 bottom-6 -translate-x-1/2 acrylic px-4 py-2 text-[12px] pointer-events-none">{t("Click to copy · Ctrl+click RGB · Shift+click keeps picking")}</div>
        </Show>
        <Show when={note()}>
          <div class="absolute left-1/2 top-16 -translate-x-1/2 acrylic px-4 py-2 pointer-events-none">{note()}</div>
        </Show>
      </Show>
    </div>
  );
}
