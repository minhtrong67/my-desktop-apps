import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import logo from "./logo.png";
import { t } from "./i18n";
import { THEMES } from "./themes";
import { CodeXml } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ArrowLeft } from "lucide-react";
import { Segmented, Toggle } from "./ui";

const DEFAULTS = { theme: "system", lang: "system", tabs: "top", wrap: true, color: true, views: { table: "view", json: "view", md: "view" }, autosave: false, restore: true, sidebar: true, formatOnSave: false, rememberSize: true, center: true, codeTheme: "app", autoFit: false, tray: false };
export type Settings = typeof DEFAULTS;

export function useSettings() {
  const [s, setS] = useState<Settings>(() => { try { const v = JSON.parse(localStorage.getItem("settings") ?? "{}"); return { ...DEFAULTS, ...v, views: { ...DEFAULTS.views, ...v.views } }; } catch { return DEFAULTS; } });
  useEffect(() => { localStorage.setItem("settings", JSON.stringify(s)); }, [s]);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { document.documentElement.dataset.theme = s.theme === "system" ? (mq.matches ? "dark" : "light") : s.theme; };
    getCurrentWindow().setTheme(s.theme === "system" ? null : (s.theme as "light" | "dark")).then(apply);
    apply(); mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [s.theme]);
  useEffect(() => {
    const win = getCurrentWindow(); let h = 0;
    const read = () => JSON.parse(localStorage.getItem("winsize") ?? "{}");
    // Rust đọc file này khi tạo cửa sổ ở lần mở sau
    const sync = () => invoke("save_window", { prefs: JSON.stringify({ ...read(), center: s.center, remember: s.rememberSize, theme: s.theme }) }).catch(() => {});
    sync();
    if (!s.rememberSize) return;
    const un = win.onResized(() => { clearTimeout(h); h = window.setTimeout(async () => {
      if (await win.isMinimized()) return;
      if (await win.isMaximized()) localStorage.setItem("winsize", JSON.stringify({ ...read(), max: true }));
      else {
        const z = (await win.innerSize()).toLogical(await win.scaleFactor());
        localStorage.setItem("winsize", JSON.stringify({ w: z.width, h: z.height, max: false }));
      }
      sync();
    }, 300); });
    return () => { clearTimeout(h); un.then(f => f()); };
  }, [s.rememberSize, s.center, s.theme]);
  return [s, (p: Partial<Settings>) => setS(o => ({ ...o, ...p })), () => setS(DEFAULTS)] as const;
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="mb-2 font-semibold">{title}</h2><div className="divide-y divide-(--line) rounded-lg border border-(--line) bg-(--card)">{children}</div></section>;
const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2"><div>{label}{hint && <div className="text-xs text-(--dim)">{hint}</div>}</div>{children}</div>;

export function Page({ s, set, reset, close }: { s: Settings; set: (p: Partial<Settings>) => void; reset: () => void; close: () => void }) {
  const [ask, setAsk] = useState(false);
  const [boot, setBoot] = useState(false);
  useEffect(() => { isEnabled().then(setBoot).catch(() => {}); }, []);
  const toggleBoot = (v: boolean) => (v ? enable() : disable()).then(() => setBoot(v)).catch(() => {});
  const sw = (k: "autosave" | "restore" | "formatOnSave" | "rememberSize" | "center" | "autoFit" | "wrap" | "color", label: string) => <Row label={t(label)}><Toggle on={s[k]} onChange={v => set({ [k]: v })} /></Row>;
  const view = (k: "table" | "json" | "md", label: string) => <Row label={label}><Segmented value={s.views[k]} onPick={v => set({ views: { ...s.views, [k]: v } })}
    items={[["view", k === "table" ? t("Bảng") : k === "json" ? t("Cây") : t("Xem")], ["source", t("Mã nguồn")], ...(k === "md" ? [["split", t("Chia đôi")] as [string, string]] : [])]} /></Row>;
  return <div className="h-full overflow-auto"><div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
    <div className="flex items-center gap-2"><button className="btn" data-tip={t("Quay lại (Esc)")} onClick={close}><ArrowLeft size={18} /></button><h1 className="text-2xl font-semibold">{t("Cài đặt")}</h1></div>
    <Card title={t("Giao diện")}>
      <Row label={t("Chủ đề")}><Segmented value={s.theme} onPick={theme => set({ theme })} items={[["system", t("Hệ thống")], ["light", t("Sáng")], ["dark", t("Tối")]]} /></Row>
      <Row label={t("Ngôn ngữ")}><Segmented value={s.lang} onPick={lang => set({ lang })} items={[["system", t("Hệ thống")], ["vi", "Tiếng Việt"], ["en", "English"]]} /></Row>
      <Row label={t("Vị trí tab")}><Segmented value={s.tabs} onPick={tabs => set({ tabs })} items={[["top", t("Ngang")], ["side", t("Dọc")]]} /></Row>
    </Card>
    <Card title={t("Chế độ xem mặc định")}>{view("table", "CSV, TSV, PSV")}{view("json", "JSON")}{view("md", "Markdown")}</Card>
    <Card title={t("Trình soạn thảo")}>
      {sw("wrap", "Tự xuống dòng")}{sw("color", "Tô màu cú pháp")}
      <div className="px-4 py-3"><div className="mb-2">{t("Màu mã nguồn")}</div><div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
        {Object.entries(THEMES).map(([id, [name, bg, fg, ...c]]) => <button key={id} aria-pressed={s.codeTheme === id} onClick={() => set({ codeTheme: id })} className={`rounded-md border-2 p-2 text-left ${s.codeTheme === id ? "border-(--accent)" : "border-(--line)"}`} style={{ background: bg || "var(--layer)", color: fg || "var(--text)" }}>
          <div className="flex gap-1">{(c.length ? c : ["var(--accent)", "#c4314b", "#13a10e", "#b86e00"]).slice(0, 4).map((x, i) => <i key={i} className="size-3 rounded-full" style={{ background: x }} />)}</div>
          <div className="mt-1 text-xs">{id === "app" ? t(name) : name}</div></button>)}
      </div></div>
    </Card>
    <Card title={t("Tệp")}>{sw("autosave", "Tự động lưu")}{sw("formatOnSave", "Định dạng khi lưu")}{sw("restore", "Mở lại file lần trước")}{sw("autoFit", "Tự giãn cột CSV")}</Card>
    <Card title={t("Cửa sổ")}>{sw("rememberSize", "Ghi nhớ kích thước")}{sw("center", "Luôn mở giữa màn hình")}
      <Row label={t("Khởi động cùng Windows")}><Toggle on={boot} onChange={toggleBoot} /></Row>
      <Row label={t("Thu xuống khay hệ thống")} hint={t("Đóng hoặc thu nhỏ sẽ ẩn vào khay")}><Toggle on={s.tray} onChange={tray => set({ tray })} /></Row></Card>
    <Card title={t("Giới thiệu")}>
      <div className="flex items-center gap-4 p-4"><img src={logo} alt="" className="size-16" /><div><div className="text-lg font-semibold">Fluent Data <span className="text-xs text-(--dim)">0.6.2</span></div><div className="text-(--dim)">{t("Xem và sửa nhanh file CSV, JSON, Markdown.")}</div></div></div>
      <Row label={t("Tác giả")}><button className="btn text-(--accent) underline" data-tip="https://github.com/minhtrong67" onClick={() => openUrl("https://github.com/minhtrong67")}>@minhtrong67</button></Row>
      <Row label={t("Hỗ trợ AI")}><span>Claude Sonnet 5.6</span></Row>
      <Row label={t("Mã nguồn mở (MIT)")}><button className="btn" data-tip={t("Mã nguồn GitHub")} aria-label={t("Mã nguồn GitHub")} onClick={() => openUrl("https://github.com/minhtrong67/my-desktop-apps")}><CodeXml size={18} /></button></Row>
    </Card>
    <button className="btn danger self-end" onClick={() => setAsk(true)}>{t("Khôi phục mặc định")}</button>
    {ask && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50">
      <div role="alertdialog" className="w-80 rounded-lg border border-(--line) bg-(--card) p-5 shadow-2xl">
        <p className="mb-4 text-base font-semibold">{t("Đặt lại toàn bộ cài đặt?")}</p>
        <div className="flex justify-end gap-2"><button autoFocus className="btn" onClick={() => setAsk(false)}>{t("Hủy")}</button><button className="btn danger" onClick={() => { reset(); setAsk(false); }}>{t("Đặt lại")}</button></div>
      </div></div>}
  </div></div>;
}
