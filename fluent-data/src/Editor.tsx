import { t } from "./i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { themeVars } from "./themes";

const RULES = {
  json: /(\/\/.*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"(?=\s*:))|("(?:\\.|[^"\\\n])*")|(\b(?:true|false|null|-?\d+(?:\.\d+)?)\b)/g,
  md: /(^```[\s\S]*?^```|`[^`\n]*`)|(^#{1,6} .*$)|(\[[^\]\n]*\]\([^)\n]*\))|(\*\*[^*\n]+\*\*)|(^[ \t]*(?:[-*+]|\d+\.|>) )/gm,
};
const CLS = { json: [5, 1, 3, 4], md: [3, 1, 3, 4, 2] };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// CSV: mỗi cột một màu
function columns(text: string) {
  const head = text.slice(0, text.indexOf("\n") >>> 0);
  const d = [",", ";", "\t", "|"].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  let col = 0;
  return text.replace(/"(?:""|[^"])*"|\n|[,;\t|]|[^",;\t|\n]+|"/g, t => {
    if (t === "\n") { col = 0; return t; }
    if (t === d) { col++; return `<span class="t5">${t}</span>`; }
    return `<span class="t${(col % 4) + 1}">${esc(t)}</span>`;
  }) + " ";
}

function paint(text: string, kind: "json" | "md" | "table") {
  if (kind === "table") return columns(text);
  let out = "", last = 0;
  for (const m of text.matchAll(RULES[kind])) {
    const group = m.slice(1).findIndex(g => g !== undefined);
    out += esc(text.slice(last, m.index)) + `<span class="t${CLS[kind][group]}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last)) + " ";
}

type P = { theme: string; text: string; kind: "json" | "md" | "table"; wrap: boolean; color: boolean; find: boolean; onClose: () => void; onType: (t: string) => void; onReplace: (t: string) => void };
const SIZE = 40_000;
// Cắt trang tại cuối dòng
const cut = (s: string, from: number) => { const i = s.indexOf("\n", from + SIZE); return i < 0 ? s.length : i + 1; };
const lineStart = (s: string, at: number) => at <= 0 ? 0 : s.lastIndexOf("\n", at - 1) + 1;

export default function Editor({ theme, text, kind, wrap, color, find, onClose, onType, onReplace }: P) {
  const ta = useRef<HTMLTextAreaElement>(null), back = useRef<HTMLPreElement>(null);
  const [q, setQ] = useState(""), [r, setR] = useState("");
  // File lớn: chỉ đưa một trang vào textarea để không bị đơ
  const big = text.length > SIZE * 2;
  const [pos, setPos] = useState({ start: 0, end: 0, text: "" });
  const start = !big ? 0 : pos.text === text ? pos.start : lineStart(text, Math.min(pos.start, text.length - 1));
  const end = !big ? text.length : pos.text === text ? pos.end : cut(text, start);
  const part = text.slice(start, end);
  const pick = useRef<[number, number] | null>(null);
  const go = (a: number) => { setPos({ start: a, end: cut(text, a), text }); ta.current?.scrollTo(0, 0); };
  const type = (v: string) => { const full = text.slice(0, start) + v + text.slice(end); setPos({ start, end: start + v.length, text: full }); onType(full); };
  const select = (a: number, b: number) => {
    const el = ta.current!; el.focus(); el.setSelectionRange(a, b);
    el.scrollTop = (el.value.slice(0, a).split("\n").length - 1) * parseFloat(getComputedStyle(el).lineHeight) - el.clientHeight / 2;
  };
  useEffect(() => { if (pick.current) { select(...pick.current); pick.current = null; } }, [start]);
  // Tắt tô màu với file lớn để gõ không bị trễ
  const lit = color && !big && part.length < 100_000;
  const html = useMemo(() => (lit ? paint(part, kind) : ""), [part, kind, lit]);
  const sync = () => { if (back.current && ta.current) { back.current.scrollTop = ta.current.scrollTop; back.current.scrollLeft = ta.current.scrollLeft; } };
  useEffect(sync, [html, wrap]);
  const re = useMemo(() => (q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi") : null), [q]);
  const count = useMemo(() => (find && re ? (text.match(re)?.length ?? 0) : 0), [text, re, find]);
  const next = () => {
    const el = ta.current!; if (!re) return;
    re.lastIndex = start + el.selectionEnd;
    let m = re.exec(text); if (!m) { re.lastIndex = 0; m = re.exec(text); }
    if (!m) return;
    const from = big && (m.index < start || m.index >= end) ? lineStart(text, m.index) : start;
    const range: [number, number] = [m.index - from, m.index - from + m[0].length];
    if (from === start) select(...range); else { pick.current = range; go(from); }
  };
  const one = () => {
    const el = ta.current!, a = start + el.selectionStart, b = start + el.selectionEnd;
    if (q && text.slice(a, b).toLowerCase() === q.toLowerCase()) onReplace(text.slice(0, a) + r + text.slice(b));
    else next();
  };
  return <div className="flex h-full min-w-0 flex-col">
    {find && <div className="flex flex-wrap items-center gap-1 p-2" onKeyDown={e => e.key === "Escape" && onClose()}>
      <input autoFocus className="field" placeholder={t("Tìm")} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && next()} />
      <input className="field" placeholder={t("Thay bằng")} value={r} onChange={e => setR(e.target.value)} />
      <button className="btn" onClick={next}>{t("Tìm tiếp")}</button><button className="btn" onClick={one}>{t("Thay")}</button>
      <button className="btn" disabled={!count} onClick={() => onReplace(text.replace(re!, () => r))}>{t("Thay tất cả")}</button>
      <span className="text-(--dim)">{count} {t("kết quả")}</span><button className="btn ml-auto" data-tip={t("Đóng")} onClick={onClose}><X size={16} /></button>
    </div>}
    <div className={`code-box relative min-h-0 flex-1 ${wrap ? "wrap" : ""}`} style={themeVars(theme)}>
      {lit && <pre ref={back} aria-hidden className="code pointer-events-none !overflow-hidden" dangerouslySetInnerHTML={{ __html: html }} />}
      <textarea ref={ta} spellCheck={false} wrap={wrap ? "soft" : "off"} className="code resize-none bg-transparent outline-none" style={lit ? { color: "transparent", caretColor: "var(--code-fg, var(--text))" } : undefined} value={part} onScroll={sync} onChange={e => type(e.target.value)} />
    </div>
    {big && <div className="flex items-center justify-center gap-2 border-t border-(--line) p-1 text-xs">
      <button className="btn" data-tip={t("Trang trước")} disabled={!start} onClick={() => go(lineStart(text, start - SIZE))}><ChevronLeft size={14} /></button>
      <span>{t("Trang")} {Math.floor(start / SIZE) + 1} / {Math.max(Math.ceil(text.length / SIZE), Math.floor(start / SIZE) + 1)}</span>
      <button className="btn" data-tip={t("Trang sau")} disabled={end >= text.length} onClick={() => go(end)}><ChevronRight size={14} /></button>
    </div>}
  </div>;
}
