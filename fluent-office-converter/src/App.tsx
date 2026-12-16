import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow, Effect, LogicalSize } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import logo from "./assets/logo.png";

const win = getCurrentWindow();

const COLORS: [string, string][] = [["docx docm odt", "#185abd"], ["xls xlsx xlsm ods csv", "#107c41"], ["pptx pptm odp", "#c43e1c"], ["pdf", "#d93025"], ["png jpg jpeg bmp", "#8764b8"], ["txt md", "#5f6b7a"]];
const FileIcon = ({ type }: { type: string }) => {
  const color = COLORS.find(([list]) => list.split(" ").includes(type))?.[1] ?? "#5f6b7a";
  return (
    <svg width="32" height="38" viewBox="0 0 32 38" className="shrink-0" role="img" aria-label={type}>
      <path d="M4 1h17l10 10v23a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="#fff" stroke={color} />
      <path d="M21 1v10h10z" fill={color} opacity=".4" />
      <rect x="1" y="20" width="30" height="12" fill={color} />
      <text x="16" y="29" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">{type.toUpperCase()}</text>
    </svg>
  );
};
const folderOf = (p: string) => p.replace(/[\\/][^\\/]*$/, "");
const DEF = { lang: "system", theme: "system", accent: "auto", size: 14, bg: "mica", remember: true, max: false, out: "", dpi: 150 };
type S = typeof DEF;
type Item = { path: string; to: string; state: "" | "run" | "ok" | "err"; msg?: string };

const T = {
  en: { convert: "Convert", settings: "Settings", add: "Add files", drop: "Drop documents, sheets, slides, PDFs or images here", all: "Convert all", clear: "Clear list", done: "Conversion finished", fail: "Some files failed. Hover ✕ for details.", bad: "Unsupported file type", lang: "Language", theme: "Theme", system: "System", light: "Light", dark: "Dark", accent: "Accent color", auto: "Auto", text: "Text size", small: "Small", medium: "Medium", large: "Large", bg: "Window background", remember: "Remember window size", max: "Always start maximized", out: "Save to", same: "Same folder as source", pick: "Choose", reset: "Reset settings", about: "Converts documents, spreadsheets, slides, PDFs and images offline on your PC.", author: "Author", keep: "keep layout", merge: "Merge PDFs", split: "Split PDFs", ranges: "Pages: 1-3,5 (empty = every page)", dpi: "Image quality (DPI)", up: "Move up" },
  vi: { convert: "Chuyển đổi", settings: "Cài đặt", add: "Thêm tệp", drop: "Kéo thả văn bản, bảng tính, trình chiếu, PDF hoặc ảnh vào đây", all: "Chuyển đổi tất cả", clear: "Xóa danh sách", done: "Đã chuyển đổi xong", fail: "Có tệp bị lỗi. Rê chuột vào ✕ để xem.", bad: "Định dạng không hỗ trợ", lang: "Ngôn ngữ", theme: "Giao diện", system: "Theo hệ thống", light: "Sáng", dark: "Tối", accent: "Màu nhấn", auto: "Tự động", text: "Cỡ chữ", small: "Nhỏ", medium: "Vừa", large: "Lớn", bg: "Nền cửa sổ", remember: "Ghi nhớ kích thước cửa sổ", max: "Luôn phóng to khi mở", out: "Lưu vào", same: "Cùng thư mục tệp gốc", pick: "Chọn", reset: "Khôi phục mặc định", about: "Chuyển đổi văn bản, bảng tính, trình chiếu, PDF và ảnh ngoại tuyến trên máy bạn.", author: "Tác giả", keep: "giữ bố cục", merge: "Gộp PDF", split: "Tách PDF", ranges: "Trang: 1-3,5 (trống = từng trang)", dpi: "Độ nét ảnh (DPI)", up: "Đưa lên" },
};

const GROUPS: [string, string][] = [
  ["docx docm odt pptx pptm odp", "pdf docx txt html"],
  ["xls xlsx xlsm ods csv", "pdf xlsx csv html txt docx"],
  ["txt md", "pdf docx html"],
  ["pdf", "docx docx-layout xlsx txt html png"],
  ["png jpg jpeg bmp", "pdf docx"],
];
const ext = (p: string) => p.split(".").pop()!.toLowerCase();
const targets = (p: string) => GROUPS.find(([i]) => i.split(" ").includes(ext(p)))?.[1].split(" ").filter((t) => t !== ext(p)) ?? [];
const load = (): S => { try { return { ...DEF, ...JSON.parse(localStorage.getItem("s") || "{}") }; } catch { return DEF; } };
const BGS = { mica: Effect.Mica, alt: Effect.Tabbed, acrylic: Effect.Acrylic, smoke: null };
const PREVIEW = { mica: "linear-gradient(135deg,#dfe7f2,#eef0f4)", alt: "linear-gradient(135deg,#c9d3e6,#e3d9e8)", acrylic: "linear-gradient(135deg,#9cc4ee99,#f2c4d899)", smoke: "#6b6b6b" };

export default function App() {
  const [s, setS] = useState(load);
  const [page, setPage] = useState<"convert" | "settings">("convert");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [ranges, setRanges] = useState("");
  const [last, setLast] = useState("");
  const t = T[(s.lang === "system" ? (navigator.language.startsWith("vi") ? "vi" : "en") : s.lang) as "en" | "vi"];
  const set = (p: Partial<S>) => setS((o) => ({ ...o, ...p }));

  const add = (paths: string[]) => {
    const good = paths.filter((p) => targets(p).length);
    if (good.length < paths.length) setToast(t.bad);
    setItems((o) => [...o, ...good.filter((p) => !o.some((i) => i.path === p)).map((path): Item => ({ path, to: targets(path)[0], state: "" }))]);
  };
  const patch = (path: string, p: Partial<Item>) => setItems((o) => o.map((i) => (i.path === path ? { ...i, ...p } : i)));

  useEffect(() => {
    const un = getCurrentWebview().onDragDropEvent((e) => { if (e.payload.type === "drop") add(e.payload.paths); });
    return () => { un.then((f) => f()); };
  }, [s.lang]);

  useEffect(() => {
    if (s.max) win.maximize();
    else if (s.remember) { const v = localStorage.getItem("win"); if (v) { const [w, h] = JSON.parse(v); win.setSize(new LogicalSize(w, h)); } }
  }, []);
  useEffect(() => {
    const f = async () => { if (s.remember && !(await win.isMaximized())) localStorage.setItem("win", JSON.stringify([innerWidth, innerHeight])); };
    addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, [s.remember]);

  useEffect(() => {
    localStorage.setItem("s", JSON.stringify(s));
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = async () => {
      const dark = s.theme === "dark" || (s.theme === "system" && mq.matches);
      const r = document.documentElement;
      r.dataset.theme = dark ? "dark" : "light";
      r.style.zoom = String(s.size / 14);
      r.style.setProperty("--acc", s.accent === "auto" ? await invoke<string>("accent_color") : s.accent);
      await win.setTheme(s.theme === "system" ? null : (s.theme as "light" | "dark"));
      const fx = BGS[s.bg as keyof typeof BGS];
      document.body.style.background = fx ? "transparent" : dark ? "#202020f2" : "#f3f3f3f2";
      await (fx ? win.setEffects({ effects: [fx] }) : win.clearEffects());
    };
    apply(); mq.addEventListener("change", apply); return () => mq.removeEventListener("change", apply);
  }, [s]);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(""), 2500); return () => clearTimeout(id); }, [toast]);

  const pick = async () => { const r = await open({ multiple: true, filters: [{ name: "Office, PDF, images", extensions: GROUPS.flatMap(([i]) => i.split(" ")) }] }); if (r) add(r); };
  const run = async () => {
    setBusy(true); let failed = false;
    for (const i of items.filter((x) => x.state !== "ok")) {
      patch(i.path, { state: "run", msg: "" });
      try { const out = await invoke<string>("convert", { input: i.path, to: i.to, outDir: s.out, dpi: s.dpi }); patch(i.path, { state: "ok", msg: out }); }
      catch (e) { failed = true; patch(i.path, { state: "err", msg: String(e) }); }
    }
    setBusy(false); setToast(failed ? t.fail : t.done);
  };
  const pdfs = items.filter((i) => ext(i.path) === "pdf").map((i) => i.path);
  const tool = async (jobs: Promise<string>[]) => {
    setBusy(true);
    try { const done = await Promise.all(jobs); setLast(done[0]); setToast(t.done); } catch (e) { setToast(String(e)); }
    setBusy(false);
  };
  const show = (path: string) => invoke("show", { path }).catch((e) => setToast(String(e)));
  const up = (n: number) => setItems((o) => { const a = [...o]; [a[n - 1], a[n]] = [a[n], a[n - 1]]; return a; });
  const finished = items.filter((i) => i.state === "ok" || i.state === "err").length;
  const percent = items.length ? Math.round((finished / items.length) * 100) : 0;

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="card flex flex-wrap items-center justify-between gap-2"><span>{label}</span><div className="flex flex-wrap items-center gap-2">{children}</div></div>
  );
  const Seg = ({ k, opts }: { k: "lang" | "theme" | "size"; opts: [string | number, string][] }) => (
    <>{opts.map(([v, l]) => <button key={v} className={s[k] === v ? "on" : ""} onClick={() => set({ [k]: v })}>{l}</button>)}</>
  );

  return (
    <div className="flex h-full flex-col">
      <header data-tauri-drag-region className="flex h-10 shrink-0 items-center gap-2 pl-3">
        <img src={logo} alt="" className="pointer-events-none size-5" />
        <span className="pointer-events-none">Fluent Office Converter</span>
        <span data-tauri-drag-region className="h-full flex-1" />
        {([["─", () => win.minimize(), "Minimize"], ["▢", () => win.toggleMaximize(), "Maximize"], ["✕", () => win.close(), "Close"]] as const).map(([i, f, l]) => (
          <button key={l} title={l} onClick={f} className="h-10 w-11 !rounded-none !border-0 !bg-transparent hover:!bg-(--line)">{i}</button>
        ))}
      </header>
      <nav className="flex gap-2 px-4 pb-2">
        <button className={page === "convert" ? "on" : ""} onClick={() => setPage("convert")}>⇄ {t.convert}</button>
        <button className={page === "settings" ? "on" : ""} onClick={() => setPage("settings")}>⚙ {t.settings}</button>
      </nav>

      {page === "convert" ? (
        <main key="c" className="page flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
          <div className="flex gap-2">
            <button disabled={busy} onClick={pick}>＋ {t.add}</button>
            <button disabled={busy || !items.length} onClick={() => { setItems([]); setLast(""); }}>🗑 {t.clear}</button>
            <button className="on ml-auto" disabled={busy || !items.some((i) => i.state !== "ok")} onClick={run}>▶ {t.all}</button>
          </div>
          {last && <button title={last} onClick={() => show(last)} className="card page truncate text-left">📂 {last}</button>}
          {pdfs.length > 0 && <div className="card flex flex-wrap items-center gap-2">
            <button disabled={busy || pdfs.length < 2} onClick={() => tool([invoke<string>("merge", { inputs: pdfs, outDir: s.out })])}>⧉ {t.merge}</button>
            <input className="ml-auto w-64" placeholder={t.ranges} value={ranges} onChange={(e) => setRanges(e.target.value)} />
            <button disabled={busy} onClick={() => tool(pdfs.map((input) => invoke<string>("split", { input, ranges, outDir: s.out })))}>✂ {t.split}</button>
          </div>}
          {busy && <div className="flex items-center gap-2"><div className="h-1.5 flex-1 rounded bg-(--line)"><div className="h-full rounded bg-(--acc) transition-all duration-300" style={{ width: percent + "%" }} /></div>{percent}%</div>}
          <div className="min-h-0 flex-1 space-y-2 overflow-auto">
            {!items.length && <button onClick={pick} className="h-full w-full !border-2 !border-dashed">{t.drop}</button>}
            {items.map((i, n) => (
              <div key={i.path} className="card page flex items-center gap-3">
                <FileIcon type={ext(i.path)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate" title={i.path}>{i.path.split(/[\\/]/).pop()}</div>
                  {i.state === "ok" && i.msg && <button title={i.msg} onClick={() => show(i.msg!)} className="mt-1 block max-w-full truncate !border-0 !bg-transparent !p-0 text-xs text-(--acc) underline">📂 {folderOf(i.msg)}</button>}
                </div>
                <button title={t.up} disabled={busy || !n} onClick={() => up(n)}>↑</button>
                <span title={i.msg}>{{ "": "", run: "⏳", ok: "✓", err: "✕" }[i.state]}</span>
                <select disabled={busy} value={i.to} onChange={(e) => patch(i.path, { to: e.target.value, state: "" })}>
                  {targets(i.path).map((x) => <option key={x} value={x}>{x.replace("-layout", "").toUpperCase()}{x.endsWith("-layout") ? ` (${t.keep})` : ""}</option>)}
                </select>
                <button disabled={busy} onClick={() => setItems((o) => o.filter((x) => x.path !== i.path))}>✕</button>
              </div>
            ))}
          </div>
        </main>
      ) : (
        <main key="s" className="page min-h-0 flex-1 space-y-2 overflow-auto px-4 pb-4">
          <Row label={t.lang}><Seg k="lang" opts={[["system", t.system], ["en", "English"], ["vi", "Tiếng Việt"]]} /></Row>
          <Row label={t.theme}><Seg k="theme" opts={[["system", t.system], ["light", t.light], ["dark", t.dark]]} /></Row>
          <Row label={t.text}><Seg k="size" opts={[[13, t.small], [14, t.medium], [16, t.large]]} /></Row>
          <Row label={t.accent}>
            <button className={s.accent === "auto" ? "on" : ""} onClick={() => set({ accent: "auto" })}>{t.auto}</button>
            {["#0078d4", "#107c10", "#d13438", "#8764b8", "#ca5010", "#038387", "#e3008c"].map((c) => <button key={c} title={c} onClick={() => set({ accent: c })} className="size-7 !rounded-full !p-0 text-white" style={{ background: c }}>{s.accent === c ? "✓" : ""}</button>)}
          </Row>
          <Row label={t.bg}>{([["mica", "Mica"], ["alt", "Mica Alt"], ["acrylic", "Acrylic"], ["smoke", "Smoke"]] as const).map(([v, l]) => <button key={v} onClick={() => set({ bg: v })} className={s.bg === v ? "!border-2 !border-(--acc)" : ""}><div className="mb-1 h-10 w-20 rounded" style={{ background: PREVIEW[v] }} />{l}</button>)}</Row>
          <Row label={t.remember}><input type="checkbox" checked={s.remember} onChange={(e) => set({ remember: e.target.checked })} /></Row>
          <Row label={t.max}><input type="checkbox" checked={s.max} onChange={(e) => { set({ max: e.target.checked }); if (e.target.checked) win.maximize(); }} /></Row>
          <Row label={t.out}>
            <span className="max-w-64 truncate">{s.out || t.same}</span>
            <button onClick={async () => { const d = await open({ directory: true }); if (d) set({ out: d }); }}>{t.pick}</button>
            {s.out && <button onClick={() => set({ out: "" })}>✕</button>}
          </Row>
          <Row label={t.dpi}>{[96, 150, 300].map((d) => <button key={d} className={s.dpi === d ? "on" : ""} onClick={() => set({ dpi: d })}>{d}</button>)}</Row>
          <div className="card flex items-center gap-4">
            <img src={logo} alt="" className="size-14" />
            <div className="space-y-1">
              <b className="text-base">Fluent Office Converter</b> <span className="opacity-60">1.3.0</span>
              <p>{t.about}</p>
              <p className="opacity-70">{t.author}: minhtrong67 · AI: Claude Sonnet 5.5</p>
            </div>
          </div>
          <button onClick={() => setS(DEF)} className="!border-[#c42b1c] !bg-[#c42b1c] font-semibold text-white">↺ {t.reset}</button>
        </main>
      )}
      {toast && <div className="card page fixed bottom-4 right-4 !bg-(--acc) text-white">{toast}</div>}
    </div>
  );
}
