import Papa from "papaparse";
import { parseJson, dumpJson } from "./views";
export type Kind = "table" | "json" | "md";

const cells = (l: string) => l.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim());
function alignTable(lines: string[]) {
  if (lines.length < 2 || !/^[\s|:-]+$/.test(lines[1])) return lines;
  const rows = lines.map(cells);
  const width = rows[0].map((_, c) => rows.reduce((m, r, i) => i === 1 ? m : Math.max(m, (r[c] ?? "").length), 3));
  return rows.map((r, i) => "| " + (i === 1 ? r : width.map((_, c) => r[c] ?? "")).map((v, c) => {
    const w = width[c] ?? 3;
    if (i !== 1) return v.padEnd(w);
    const a = v.startsWith(":") ? ":" : "", b = v.endsWith(":") ? ":" : "";
    return a + "-".repeat(w - a.length - b.length) + b;
  }).join(" | ") + " |");
}
function markdown(text: string) {
  const out: string[] = [];
  let fence = "", table: string[] = [];
  const flush = () => { out.push(...alignTable(table)); table = []; };
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const mark = raw.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) { out.push(raw); if (mark?.startsWith(fence)) fence = ""; continue; }
    if (/^ {0,3}\|/.test(raw)) { table.push(raw); continue; }
    flush();
    if (mark) { fence = mark; out.push(raw); continue; }
    const line = (/\S {2,}$/.test(raw) ? raw.trimEnd() + "  " : raw.trimEnd())
      .replace(/^(#{1,6})[ \t]+/, "$1 ").replace(/^( {0,3})[*+] (?!\s*[*+])/, "$1- ");
    if (line || out[out.length - 1]) out.push(line);
  }
  flush();
  return out.join("\n").replace(/\n*$/, "\n");
}
export function formatText(text: string, kind: Kind, ext: string) {
  if (kind === "json") return dumpJson(parseJson(text, ext), ext);
  if (kind === "md") return markdown(text);
  const p = Papa.parse<string[]>(text, { delimiter: ext === "tsv" || ext === "tab" ? "\t" : ext === "psv" ? "|" : "", skipEmptyLines: true });
  if (p.errors.some(e => e.type === "Quotes")) throw new Error("CSV có dấu nháy chưa đóng");
  const n = p.data.reduce((m, r) => Math.max(m, r.length), 0);
  return Papa.unparse(p.data.map(r => [...r, ...Array(n - r.length).fill("")]), { delimiter: p.meta.delimiter, newline: "\n" }) + "\n";
}
