// Converts other table-like formats (JSON, JSON Lines, Markdown, HTML, XML) to rows and back.
// Everything here is pure and has no UI, so it can be tested on its own.

export interface Table { head: string[]; rows: string[][]; label?: string }

/** Extensions that are turned into a table when opened. */
export const CONVERT_EXT = ['json', 'jsonl', 'ndjson', 'md', 'markdown', 'html', 'htm', 'xml'];

const cell = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** Rows of plain objects become columns (keys are merged in the order they first appear). */
function fromRecords(list: unknown[]): Table {
  const head: string[] = [], seen = new Set<string>();
  for (const r of list) if (r && typeof r === 'object' && !Array.isArray(r)) for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); head.push(k); }
  if (!head.length) throw new Error('no records');
  const rows = list.map(r => (r && typeof r === 'object' && !Array.isArray(r) ? head.map(k => cell((r as Record<string, unknown>)[k])) : head.map((_, i) => (i === 0 ? cell(r) : ''))));
  return { head, rows };
}

function fromValue(v: unknown): Table {
  if (Array.isArray(v)) {
    if (!v.length) return { head: [], rows: [] };
    if (v.every(Array.isArray)) {
      const a = v as unknown[][];
      return { head: a[0].map(cell), rows: a.slice(1).map(r => r.map(cell)) };
    }
    if (v.some(x => x && typeof x === 'object')) return fromRecords(v);
    return { head: ['value'], rows: v.map(x => [cell(x)]) };
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    // wrappers like { "data": [ ... ] } or { "results": [ ... ] }
    const arr = Object.values(o).find(x => Array.isArray(x) && x.length && x.some(y => y && typeof y === 'object'));
    if (arr) return fromValue(arr);
    const vals = Object.values(o);
    // { "a": {..}, "b": {..} }: the key becomes the first column
    if (vals.length && vals.every(x => x && typeof x === 'object' && !Array.isArray(x))) {
      const t = fromRecords(vals);
      return { head: ['key', ...t.head], rows: t.rows.map((r, i) => [Object.keys(o)[i], ...r]) };
    }
    return fromRecords([o]);
  }
  throw new Error('not a table');
}

export const fromJson = (text: string): Table => fromValue(JSON.parse(text.replace(/^\uFEFF/, '')));

export function fromJsonLines(text: string): Table {
  const list = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(l => JSON.parse(l));
  return fromValue(list);
}

/* ------------------------------- Markdown ------------------------------- */

function splitMdRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const out: string[] = []; let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; }
    else if (s[i] === '|') { out.push(cur); cur = ''; }
    else cur += s[i];
  }
  out.push(cur);
  return out.map(c => c.trim().replace(/<br\s*\/?>/gi, '\n'));
}

/** First pipe table in the document. */
export function fromMarkdown(text: string): Table {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const isSep = (l: string) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l) && l.includes('-');
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].includes('|') && isSep(lines[i + 1])) {
      const head = splitMdRow(lines[i]), rows: string[][] = [];
      for (let j = i + 2; j < lines.length && lines[j].includes('|') && lines[j].trim(); j++) {
        const r = splitMdRow(lines[j]);
        rows.push(head.map((_, k) => r[k] ?? ''));
      }
      return { head, rows };
    }
  }
  throw new Error('no table');
}

/* --------------------------------- HTML --------------------------------- */

/** Every <table> in the page. */
export function fromHtml(text: string): Table[] {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const out: Table[] = [];
  doc.querySelectorAll('table').forEach(tb => {
    const trs = [...tb.querySelectorAll('tr')].filter(tr => tr.closest('table') === tb);
    const grid = trs.map(tr => [...tr.children].filter(c => c.tagName === 'TD' || c.tagName === 'TH').map(c => (c.textContent || '').replace(/\s+/g, ' ').trim()));
    if (!grid.length) return;
    const w = Math.max(...grid.map(r => r.length));
    const pad = (r: string[]) => Array.from({ length: w }, (_, i) => r[i] ?? '');
    out.push({ head: pad(grid[0]), rows: grid.slice(1).map(pad) });
  });
  if (!out.length) throw new Error('no table');
  return out;
}

/* ---------------------------------- XML ---------------------------------- */

/** Repeated child elements become rows; their attributes and child elements become columns. */
export function fromXml(text: string): Table {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('invalid xml');
  let parent: Element = doc.documentElement;
  // step into single-child wrappers until the children repeat
  const nonLeaf = (e: Element) => [...e.children].some(c => c.children.length);
  while (parent.children.length === 1 && nonLeaf(parent.children[0])) parent = parent.children[0];
  const kids = [...parent.children];
  if (!kids.length) throw new Error('no records');
  const tag = kids[0].tagName;
  const recs = kids.filter(k => k.tagName === tag);
  const head: string[] = [], seen = new Set<string>();
  const add = (k: string) => { if (!seen.has(k)) { seen.add(k); head.push(k); } };
  const data = recs.map(r => {
    const m: Record<string, string> = {};
    for (const a of [...r.attributes]) { add(a.name); m[a.name] = a.value; }
    if (!r.children.length) { add(tag); m[tag] = (r.textContent || '').trim(); }
    for (const c of [...r.children]) { add(c.tagName); m[c.tagName] = (c.textContent || '').trim(); }
    return m;
  });
  return { head, rows: data.map(m => head.map(h => m[h] ?? '')) };
}

/* ------------------------------- converting ------------------------------- */

/** One or more tables from the text of a file, chosen by its extension. */
export function tablesFromText(ext: string, text: string): Table[] {
  if (ext === 'json') return [fromJson(text)];
  if (ext === 'jsonl' || ext === 'ndjson') return [fromJsonLines(text)];
  if (ext === 'md' || ext === 'markdown') return [fromMarkdown(text)];
  if (ext === 'html' || ext === 'htm') return fromHtml(text);
  return [fromXml(text)];
}

/* -------------------------------- exporting -------------------------------- */

export function toJsonLines(head: string[], rows: string[][]): string {
  return rows.map(r => JSON.stringify(Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))).join('\n') + '\n';
}

const xmlEsc = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c] as string));

/** A column name that is a valid, unique XML element name. */
function xmlNames(head: string[]): string[] {
  const used = new Set<string>();
  return head.map((h, i) => {
    let n = h.trim().replace(/[^\p{L}\p{N}_.-]+/gu, '_').replace(/^([^\p{L}_])/u, '_$1') || `col${i + 1}`;
    while (used.has(n)) n += '_';
    used.add(n);
    return n;
  });
}

export function toXml(head: string[], rows: string[][]): string {
  const names = xmlNames(head);
  const body = rows.map(r => '  <row>\n' + names.map((n, i) => `    <${n}>${xmlEsc(r[i] ?? '')}</${n}>`).join('\n') + '\n  </row>').join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n${body}\n</rows>\n`;
}

const ident = (s: string) => '"' + s.replace(/"/g, '""') + '"';
const sqlValue = (v: string) => (v === '' ? 'NULL' : /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v) ? v : "'" + v.replace(/'/g, "''") + "'");

/** INSERT statements, 500 rows each. Empty cells become NULL and plain numbers stay numbers. */
export function toSql(table: string, head: string[], rows: string[][]): string {
  const name = ident(table.replace(/[^\p{L}\p{N}_]+/gu, '_') || 'data');
  const cols = head.map(ident).join(', ');
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map(r => '  (' + head.map((_, k) => sqlValue(r[k] ?? '')).join(', ') + ')');
    out.push(`INSERT INTO ${name} (${cols}) VALUES\n${chunk.join(',\n')};`);
  }
  return out.join('\n\n') + '\n';
}
