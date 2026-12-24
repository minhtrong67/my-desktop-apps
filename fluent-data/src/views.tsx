import { t } from "./i18n";
import { useDeferredValue, useMemo, useState, type MouseEvent } from "react";
import Papa from "papaparse";
import JSON5 from "json5";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Plus, Trash2, Columns3 } from "lucide-react";

type P = { text: string; ext: string; onChange: (t: string) => void };
const ROW = 32;

export function Table({ text, ext, onChange, autoFit }: P & { autoFit: boolean }) {
  const parsed = useMemo(() => Papa.parse<string[]>(text.replace(/\r?\n$/, ""), { delimiter: ext === "tsv" || ext === "tab" ? "\t" : ext === "psv" ? "|" : "" }), [text, ext]);
  const rows = parsed.data;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<[number, number]>([-1, 1]);
  const [top, setTop] = useState(0);
  const [sel, setSel] = useState<[number, number]>([0, 0]);
  const [edit, setEdit] = useState(false);
  const cols = useMemo(() => rows.reduce((m, r) => Math.max(m, r.length), 1), [rows]);
  // Chỉ lọc/sắp xếp chỉ số dòng, không đổi dữ liệu trong file
  const view = useMemo(() => {
    const k = q.toLowerCase(), [c, d] = sort;
    const ids: number[] = [];
    for (let i = 1; i < rows.length; i++) if (!k || rows[i].some(v => v.toLowerCase().includes(k))) ids.push(i);
    if (c >= 0) ids.sort((a, b) => d * (rows[a][c] ?? "").localeCompare(rows[b][c] ?? "", undefined, { numeric: true }));
    return ids;
  }, [rows, q, sort]);
  // Đo theo 200 dòng đầu để không chậm với file lớn
  const widths = useMemo(() => autoFit ? Array.from({ length: cols }, (_, c) => Math.min(480, Math.max(80, 36 + 8 * rows.slice(0, 200).reduce((m, r) => Math.max(m, r[c]?.length ?? 0), 0)))) : [], [rows, cols, autoFit]);
  const save = (next: string[][]) => onChange(Papa.unparse(next, { delimiter: parsed.meta.delimiter, newline: parsed.meta.linebreak }));
  const set = (r: number, c: number, v: string) => {
    if ((rows[r]?.[c] ?? "") === v) return;
    const next = rows.map(x => [...x]);
    while (next[r].length <= c) next[r].push("");
    next[r][c] = v; save(next);
  };
  const start = Math.max(0, Math.floor(top / ROW) - 5);
  const cell = (r: number, c: number) => {
    const v = rows[r]?.[c] ?? "", active = sel[0] === r && sel[1] === c;
    return <div key={c} className="cell" style={{ width: widths[c], ...(active && { outline: "2px solid var(--accent)", outlineOffset: -2 }) }}
      onClick={() => setSel([r, c])} onDoubleClick={() => { setSel([r, c]); setEdit(true); }}>
      {active && edit ? <input autoFocus className="w-full bg-transparent outline-none" defaultValue={v}
        onBlur={e => { set(r, c, e.target.value); setEdit(false); }}
        onKeyDown={e => { if (e.key === "Escape") e.currentTarget.value = v; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }} /> : v}
    </div>;
  };
  return <div className="flex h-full flex-col">
    <div className="flex flex-wrap items-center gap-1 p-2">
      <input className="field w-56" placeholder={t("Tìm trong bảng")} value={q} onChange={e => setQ(e.target.value)} />
      <button className="btn" onClick={() => save([...rows, Array(cols).fill("")])}><Plus size={16} />{t("Thêm dòng")}</button>
      <button className="btn" onClick={() => save(rows.map((r, i) => [...r, ...Array(cols - r.length).fill(""), i ? "" : `cột ${cols + 1}`]))}><Columns3 size={16} />{t("Thêm cột")}</button>
      <button className="btn" disabled={!sel[0]} onClick={() => { save(rows.filter((_, i) => i !== sel[0])); setSel([0, 0]); }}><Trash2 size={16} />{t("Xóa dòng")}</button>
      <button className="btn" disabled={cols < 2} onClick={() => save(rows.map(r => r.filter((_, i) => i !== sel[1])))}><Trash2 size={16} />{t("Xóa cột")}</button>
      <span className="ml-auto text-(--dim)">{view.length} {t("dòng")}, {cols} {t("cột")}</span>
    </div>
    <div className="flex-1 overflow-auto" onScroll={e => setTop(e.currentTarget.scrollTop)}>
      <div className="sticky top-0 z-10 flex w-max bg-(--card) font-semibold">
        {Array.from({ length: cols }, (_, c) => <div key={c} className="relative">{cell(0, c)}
          <button data-tip={t("Sắp xếp")} className="absolute right-1 top-1 px-1 text-(--accent)" onClick={() => setSort([c, sort[0] === c ? -sort[1] : 1])}>{sort[0] === c ? (sort[1] > 0 ? "↑" : "↓") : "↕"}</button></div>)}
      </div>
      <div style={{ height: view.length * ROW, position: "relative" }}>
        <div className="w-max" style={{ position: "absolute", top: start * ROW }}>
          {view.slice(start, start + 45).map(r => <div key={r} className="flex">{Array.from({ length: cols }, (_, c) => cell(r, c))}</div>)}
        </div>
      </div>
    </div>
  </div>;
}

type Path = (string | number)[];
function Node({ k, v, path, set }: { k: string; v: unknown; path: Path; set?: (p: Path, v: unknown) => void }) {
  const [open, setOpen] = useState(path.length < 1);
  const [limit, setLimit] = useState(200);
  if (v && typeof v === "object") {
    const keys = Object.keys(v);
    return <div>
      <button className="hover:bg-(--hover) rounded px-1" onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} <b>{k}</b> <span className="text-(--dim)">{Array.isArray(v) ? `[${keys.length}]` : `{${keys.length}}`}</span></button>
      {open && <div className="ml-3 border-l border-(--line) pl-3">
        {keys.slice(0, limit).map(x => <Node key={x} k={x} v={(v as any)[x]} path={[...path, x]} set={set} />)}
        {keys.length > limit && <button className="btn" onClick={() => setLimit(limit + 500)}>{t("Xem thêm")}</button>}
      </div>}
    </div>;
  }
  const s = JSON.stringify(v) ?? String(v);
  return <div className="flex gap-2 px-1"><span>{k}:</span>
    {set ? <input key={s} className="min-w-0 flex-1 rounded bg-transparent px-1 text-(--accent) focus:bg-(--card)" defaultValue={s}
      onBlur={e => { const t = e.target.value; if (t === s) return; let n: unknown = t; try { n = JSON.parse(t); } catch {} set(path, n); }}
      onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()} />
      : <span className="text-(--accent)">{s}</span>}
  </div>;
}

export const isLines = (ext: string) => ext === "jsonl" || ext === "ndjson";
export const parseJson = (s: string, ext: string, t = s.replace(/^\uFEFF/, "")) => isLines(ext) ? t.split("\n").filter(l => l.trim()).map(l => JSON.parse(l))
  : ext === "jsonc" || ext === "json5" ? JSON5.parse(t) : JSON.parse(t);
export const dumpJson = (v: any, ext: string, min = false) => isLines(ext) ? v.map((x: unknown) => JSON.stringify(x)).join("\n") + "\n" : JSON.stringify(v, null, min ? 0 : 2);

export function Tree({ text, ext, onChange }: P) {
  const res = useMemo(() => { try { return { v: parseJson(text, ext) }; } catch (e) { return { err: String(e) }; } }, [text, ext]);
  if (res.err) return <p className="p-4">{t("JSON chưa hợp lệ, hãy sửa ở chế độ Mã nguồn.")} {res.err}</p>;
  // jsonc/json5: cây chỉ đọc để không làm mất chú thích
  const set = ext === "jsonc" || ext === "json5" ? undefined : (p: Path, n: unknown) => {
    const root = { r: parseJson(text, ext) }; let o: any = root; const full = ["r", ...p];
    full.slice(0, -1).forEach(x => o = o[x]); o[full[full.length - 1]] = n; onChange(dumpJson(root.r, ext));
  };
  return <div className="h-full select-text overflow-auto p-4 font-mono"><Node k="root" v={res.v} path={[]} set={set} /></div>;
}

export function Preview({ text }: { text: string }) {
  const deferred = useDeferredValue(text);
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(deferred, { async: false }), { FORBID_TAGS: ["style", "form"] }), [deferred]);
  const click = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a"); if (!a) return;
    e.preventDefault(); const h = a.getAttribute("href") ?? "";
    if (/^(https?:|mailto:)/i.test(h)) openUrl(h);
  };
  return <div className="h-full overflow-auto"><article className="md" onClick={click} dangerouslySetInnerHTML={{ __html: html }} /></div>;
}
