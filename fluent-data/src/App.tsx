import { useDeferredValue, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save, ask } from "@tauri-apps/plugin-dialog";
import { Settings as Gear, PanelLeft, X, Search, FolderOpen, Save, SaveAll, FilePlus, Eye, Code, Columns2, WandSparkles, Undo2 } from "lucide-react";
import { Menu, Segmented } from "./ui";
import { Tooltip, ScrollTop } from "./overlay";
import { t, setLang } from "./i18n";
import { formatText, type Kind } from "./format";
import { Table, Tree, Preview } from "./views";
import Editor from "./Editor";
import { useSettings, Page } from "./settings";

const TYPES = { table: ["csv", "tsv", "tab", "psv"], json: ["json", "jsonc", "json5", "jsonl", "ndjson", "geojson"], md: ["md", "markdown", "mdx"] };
const filters = [{ name: "Tài liệu hỗ trợ", extensions: Object.values(TYPES).flat() }];
type Mode = "view" | "source" | "split";

const WELCOME = "# Fluent Data\n";
const welcome = () => `${WELCOME}\n${t("Kéo thả file vào đây hoặc nhấn **Ctrl+O**.")}\n`;

type Doc = { id: number; path: string; ext: string; text: string; saved: string; history: string[]; mode: Mode };
const kindOf = (ext: string): Kind => TYPES.table.includes(ext) ? "table" : TYPES.json.includes(ext) ? "json" : "md";
let uid = 0;
const make = (path: string, ext: string, text: string, mode: Mode = "view"): Doc => ({ id: ++uid, path, ext, text, saved: text, history: [], mode });
const SESSION: string[] = (() => { try { return JSON.parse(localStorage.getItem("session") ?? "[]"); } catch { return []; } })();
const isDirty = (d: Doc) => d.text !== d.saved;

export default function App() {
  const [s, set, reset] = useSettings();
  setLang(s.lang);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);
  useEffect(() => { if (!toast) return; const h = setTimeout(() => setToast(null), toast.bad ? 5000 : 2500); return () => clearTimeout(h); }, [toast]);
  const [docs, setDocs] = useState<Doc[]>(() => [make("", "md", welcome())]);
  const [active, setActive] = useState(1);
  const [filter, setFilter] = useState("");
  const [find, setFind] = useState(false);
  const [settings, setSettings] = useState(false);
  const doc = docs.find(d => d.id === active) ?? docs[docs.length - 1];
  const dirty = isDirty(doc), mode = doc.mode, history = doc.history;
  const kind = kindOf(doc.ext);
  const later = useDeferredValue(doc.text);
  const live = useRef({ docs, doc, s }); live.current = { docs, doc, s };

  const patch = (id: number, f: (d: Doc) => Partial<Doc>) => setDocs(l => l.map(d => d.id === id ? { ...d, ...f(d) } : d));
  const fail = (e: unknown) => setToast({ msg: t(e instanceof Error ? e.message : String(e)), bad: true });
  const add = (d: Doc, focus = true) => { setDocs(l => [...l.filter(x => x.path || !x.text.startsWith(WELCOME)), d]); if (focus) { setActive(d.id); setSettings(false); } };
  const load = async (path: string, focus = true) => {
    const had = live.current.docs.find(d => d.path === path);
    if (had) { if (focus) { setActive(had.id); setSettings(false); } return; }
    try {
      const text = await invoke<string>("read_text", { path });
      const ext = path.split(".").pop()!.toLowerCase();
      add(make(path, ext, text, live.current.s.views[kindOf(ext)] as Mode), focus);
    } catch (e) { fail(e); }
  };
  const closeTab = async (id: number) => {
    const d = live.current.docs.find(x => x.id === id)!;
    if (isDirty(d) && !(await ask(t("Bỏ các thay đổi chưa lưu?"), { title: "Fluent Data", kind: "warning" }))) return;
    const rest = live.current.docs.filter(x => x.id !== id);
    const next = rest.length ? rest : [make("", "md", welcome())];
    setDocs(next); if (id === live.current.doc.id) setActive(next[next.length - 1].id);
  };
  const pick = async () => { const p = await open({ filters, multiple: true }); for (const f of p ?? []) await load(f); };
  const create = (ext: string) => {
    if (!ext) return;
    add(make("", ext, ext === "csv" ? "cột 1,cột 2\n," : ext === "json" ? "{}" : "", s.views[kindOf(ext)] as Mode));
  };
  const write = async (as = false, id = live.current.doc.id, quiet = false) => {
    let d = live.current.docs.find(x => x.id === id)!;
    // Chỉ định dạng khi người dùng chủ động lưu; bỏ qua JSONC/JSON5 để giữ chú thích
    if (!quiet && live.current.s.formatOnSave && d.ext !== "jsonc" && d.ext !== "json5") {
      try { const text = formatText(d.text, kindOf(d.ext), d.ext); if (text !== d.text) { patch(id, x => ({ text, history: [...x.history.slice(-9), x.text] })); d = { ...d, text }; } } catch {}
    }
    const path = !as && d.path ? d.path : await save({ defaultPath: d.path || `moi.${d.ext}`, filters: [{ name: d.ext, extensions: [d.ext] }] });
    if (!path) return;
    try { await invoke("write_text", { path, content: d.text }); patch(id, () => ({ path, saved: d.text })); if (!quiet) setToast({ msg: t("Đã lưu") }); } catch (e) { fail(e); }
  };
  const change = (text: string) => patch(doc.id, d => ({ text, history: [...d.history.slice(-9), d.text] }));
  const type = (text: string) => patch(doc.id, () => ({ text }));
  const undo = () => patch(doc.id, d => d.history.length ? { text: d.history[d.history.length - 1], history: d.history.slice(0, -1) } : {});
  const setMode = (m: Mode) => patch(doc.id, () => ({ mode: m }));
  const format = async () => {
    if ((doc.ext === "jsonc" || doc.ext === "json5") && !(await ask(t("Định dạng sẽ xóa chú thích. Tiếp tục?")))) return;
    try { const out = formatText(doc.text, kind, doc.ext); if (out !== doc.text) change(out); setToast({ msg: t("Đã định dạng") }); } catch (e) { fail(e); }
  };
  const search = () => { if (mode === "view") setMode("source"); setFind(true); };

  useEffect(() => {
    const win = getCurrentWindow();
    const take = async () => { const list = await invoke<string[]>("take_files"); for (const f of list) await load(f); return list.length; };
    (async () => {
      // File được mở từ Explorer hiện trước, phiên cũ nạp nền sau
      // Hiện cửa sổ sau khi file đầu tiên đã được vẽ
      const ready = () => setTimeout(() => invoke("ready"), 30);
      const opened = await take();
      if (!live.current.s.restore) return ready();
      const last = localStorage.getItem("active");
      if (!opened && last && SESSION.includes(last)) await load(last);
      ready();
      for (const f of SESSION) if (f !== last || opened) await load(f, false);
    })();
    const leave = async () => !live.current.docs.some(isDirty) || ask(t("Còn tab chưa lưu. Vẫn thoát?"), { title: "Fluent Data", kind: "warning" });
    // Không còn gì chưa lưu thì hủy cửa sổ để giải phóng WebView2
    const toTray = () => live.current.docs.some(isDirty) || !live.current.s.restore ? win.hide() : win.destroy();
    const subs = [
      listen("wake", take),
      listen("quit-request", async () => { if (await leave()) await invoke("quit"); }),
      getCurrentWebview().onDragDropEvent(async e => { if (e.payload.type === "drop") for (const f of e.payload.paths) await load(f); }),
      win.onCloseRequested(async e => { e.preventDefault(); if (live.current.s.tray) await toTray(); else if (await leave()) await invoke("quit"); }),
      win.onResized(async () => { if (live.current.s.tray && await win.isMinimized()) await toTray(); }),
    ];
    return () => subs.forEach(x => x.then(f => f()));
  }, []);
  useEffect(() => { invoke("set_tray", { visible: s.tray, open: t("Mở"), exit: t("Thoát") }).catch(() => {}); }, [s.tray, s.lang]);
  useEffect(() => { if (doc.path) localStorage.setItem("active", doc.path); }, [doc.path]);
  const paths = docs.map(d => d.path).filter(Boolean).join("\n");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    localStorage.setItem("session", JSON.stringify(paths ? paths.split("\n") : []));
  }, [paths]);
  useEffect(() => {
    if (!s.autosave) return;
    const h = setTimeout(() => docs.filter(d => d.path && isDirty(d)).forEach(d => write(false, d.id, true)), 1500);
    return () => clearTimeout(h);
  }, [docs, s.autosave]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettings(false);
      if (e.altKey && e.shiftKey && e.code === "KeyF") { e.preventDefault(); format(); return; }
      if (!e.ctrlKey) return;
      const k = e.key.toLowerCase();
      const run: Record<string, () => void> = {
        b: () => set({ sidebar: !live.current.s.sidebar }), o: pick, n: () => create("md"), w: () => closeTab(doc.id), f: search, h: search, ",": () => setSettings(true),
        s: () => { (document.activeElement as HTMLElement)?.blur(); setTimeout(() => write(e.shiftKey)); },
      };
      if (run[k]) { e.preventDefault(); run[k](); }
      else if (k === "z" && !(e.target as HTMLElement).matches("input,textarea")) undo();
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  });

  const source = <Editor key={doc.id} text={doc.text} kind={kind} theme={s.codeTheme} wrap={s.wrap} color={s.color} find={find} onClose={() => setFind(false)} onType={type} onReplace={change} />;
  const view = kind === "table" ? <Table key={doc.id} autoFit={s.autoFit} text={doc.text} ext={doc.ext} onChange={change} /> : kind === "json" ? <Tree key={doc.id} text={doc.text} ext={doc.ext} onChange={change} /> : <Preview text={doc.text} />;
  const name = (d: Doc) => d.path.split(/[\\/]/).pop() || `Mới.${d.ext}`;
  const label = (icon: typeof Eye, txt: string) => { const I = icon; return <><I size={15} /><span className="max-md:hidden">{txt}</span></>; };
  const side = s.tabs === "side";
  const tabs = <nav className={side ? "flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pl-2" : "flex shrink-0 gap-1 overflow-x-auto px-2 pt-1"}>
    {(side ? docs.filter(d => name(d).toLowerCase().includes(filter.toLowerCase())) : docs).map(d => <div key={d.id} className={`tab ${d.id === doc.id ? "tab-on" : ""}`}>
      <button className={`truncate px-3 py-1.5 text-left ${side ? "min-w-0 flex-1" : "max-w-52"}`} data-tip={d.path} onClick={() => setActive(d.id)}>{name(d)}</button>
      {isDirty(d) && <span className="size-2 rounded-full bg-(--accent)" />}
      <button className="rounded p-1 opacity-60 hover:bg-(--hover) hover:opacity-100" data-tip={t("Đóng (Ctrl+W)")} onClick={() => closeTab(d.id)}><X size={13} /></button>
    </div>)}
  </nav>;
  const lines = useMemo(() => { let n = 1; for (let i = later.indexOf("\n"); i >= 0; i = later.indexOf("\n", i + 1)) n++; return n; }, [later]);
  const sep = <span className="mx-1 h-5 w-px bg-(--line)" />;

  if (settings) return <div className="h-full select-none"><Page s={s} set={set} reset={reset} close={() => setSettings(false)} /><Tooltip /><ScrollTop /></div>;

  return <div className="flex h-full select-none flex-col">
    <header className="flex flex-wrap items-center gap-1 px-2 py-1.5">
      {side && <button className="btn" data-tip={t("Ẩn/hiện thanh bên (Ctrl+B)")} aria-pressed={s.sidebar} onClick={() => set({ sidebar: !s.sidebar })}><PanelLeft size={16} /></button>}
      <Menu label={label(FilePlus, t("Mới"))} items={[["csv", "CSV"], ["json", "JSON"], ["md", "Markdown"]]} onPick={create} />
      <button className="btn" data-tip={t("Mở (Ctrl+O)")} onClick={pick}>{label(FolderOpen, t("Mở"))}</button>
      <button className="btn" data-tip={t("Lưu (Ctrl+S)")} disabled={!dirty && !!doc.path} onClick={() => write()}>{label(Save, t("Lưu"))}</button>
      <button className="btn" data-tip={t("Lưu thành (Ctrl+Shift+S)")} onClick={() => write(true)}><SaveAll size={15} /></button>
      {sep}
      <button className="btn" data-tip={t("Hoàn tác")} disabled={!history.length} onClick={undo}><Undo2 size={15} /></button>
      <button className="btn" data-tip={t("Tìm và thay thế (Ctrl+F)")} onClick={search}><Search size={15} /></button>
      <button className="btn" data-tip={t("Định dạng (Shift+Alt+F)")} onClick={format}>{label(WandSparkles, t("Định dạng"))}</button>
      <div className="ml-auto flex items-center gap-1">
        <Segmented value={mode} onPick={m => setMode(m as Mode)} items={[["view", label(Eye, kind === "table" ? t("Bảng") : kind === "json" ? t("Cây") : t("Xem"))], ["source", label(Code, t("Mã nguồn"))], ...(kind === "md" ? [["split", label(Columns2, t("Chia đôi"))] as [string, JSX.Element]] : [])]} />
        {sep}
        <button className="btn" data-tip={t("Cài đặt (Ctrl+,)")} onClick={() => setSettings(true)}><Gear size={16} /></button>
      </div>
    </header>
    {!side && tabs}
    <div className="flex min-h-0 flex-1 pt-1">
      {side && <aside className={`flex shrink-0 overflow-hidden transition-[width,opacity] duration-200 motion-reduce:transition-none ${s.sidebar ? "w-52" : "w-0 opacity-0"}`} inert={!s.sidebar}>
        <div className="flex w-52 shrink-0 flex-col gap-2"><input className="field ml-2" placeholder={t("Tìm file đang mở")} value={filter} onChange={e => setFilter(e.target.value)} />{tabs}</div>
      </aside>}
      <main className="mx-2 min-w-0 flex-1 overflow-hidden rounded-lg border border-(--line) bg-(--layer)">
        {mode === "source" ? source : mode === "split" && kind === "md" ? <div className="grid h-full grid-cols-2 divide-x divide-(--line)">{source}{view}</div> : view}
      </main>
    </div>
    <footer className="mt-1.5 bg-(--card) flex h-7 shrink-0 items-center border-t border-(--line) px-2 text-xs text-(--dim)">
      <span className="min-w-0 flex-1 truncate px-1">{doc.path || t("Chưa lưu vào file")}</span>
      {[dirty ? t("Chưa lưu") : t("Không có thay đổi"), `${t("Số dòng")}: ${lines.toLocaleString()}`, `${doc.text.length.toLocaleString()} ${t("ký tự")}`, doc.ext.toUpperCase()].map((x, i) => <span key={i} className="whitespace-nowrap border-l border-(--line) px-2">{x}</span>)}
      <button className="h-full whitespace-nowrap border-l border-(--line) px-2 hover:bg-(--hover)" onClick={() => set({ wrap: !s.wrap })}>{t("Xuống dòng")}: {s.wrap ? t("bật") : t("tắt")}</button>
    </footer>
    <Tooltip /><ScrollTop key={`${doc.id}${mode}`} />
    {toast && <div role="status" className={`toast ${toast.bad ? "border-l-red-500" : "border-l-(--accent)"}`}>{toast.msg}</div>}
  </div>;
}
