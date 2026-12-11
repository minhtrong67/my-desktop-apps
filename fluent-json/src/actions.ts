import { ed } from './editor';
import { analyze, escapeText, hasComments, indentString, parseJson, stringifyNode, unescapeText, type JArray, type JNode } from './json';
import { t } from './i18n';
import { copyText, dialog, toast } from './ui';
import { settings } from './settings';

const indent = () => indentString(settings.indent);

/** Toolbar actions give feedback through the editor flash only. Errors still use toasts. */
function done() { ed.flash(); }

interface Parsed { node: JNode; jsonl: boolean; lenient: boolean }

/** Parse the whole document; falls back to the lenient parser so Format also repairs. */
function parsed(): Parsed | null {
  const text = ed.text();
  if (!text.trim()) return null;
  const r = analyze(text);
  if (r.ok && r.node) return { node: r.node, jsonl: r.kind === 'jsonl', lenient: !!r.lenient };
  if (r.repairable) return { node: parseJson(text, { lenient: true }), jsonl: false, lenient: false };
  if (r.error) toast(t('toast.invalid', { l: r.error.line, c: r.error.col }), 'error');
  return null;
}

/** JSONC and JSON5 comments cannot survive a rewrite, so ask first. */
async function keepGoing(p: Parsed): Promise<boolean> {
  if (!p.lenient || !hasComments(ed.text())) return true;
  const r = await dialog({
    title: t('dlg.commentsTitle'), body: t('dlg.commentsBody'), icon: 'warn',
    actions: [{ id: 'cancel', label: t('dlg.cancel'), icon: 'close' }, { id: 'go', label: t('dlg.continue'), primary: true }],
  });
  return r === 'go';
}

/** Serialise: JSON Lines keeps one compact value per line, everything else is one document. */
function render(p: Parsed, o: { indent?: string; sort?: 'asc' | 'desc' } = {}): string {
  if (p.jsonl) return (p.node as JArray).items.map((n) => stringifyNode(n, { sort: o.sort })).join('\n') + '\n';
  return stringifyNode(p.node, o);
}

export async function format() {
  const p = parsed(); if (!p || !(await keepGoing(p))) return;
  ed.replaceAll(render(p, { indent: indent() }));
  done();
}
export async function minify() {
  const p = parsed(); if (!p || !(await keepGoing(p))) return;
  ed.replaceAll(render(p));
  done();
}
export async function sortKeys(order: 'asc' | 'desc') {
  const p = parsed(); if (!p || !(await keepGoing(p))) return;
  const minified = !ed.text().includes('\n');
  ed.replaceAll(render(p, { indent: minified ? '' : indent(), sort: order }));
  done();
}
export async function repair() {
  const text = ed.text();
  if (!text.trim()) return;
  const cur = analyze(text);
  try {
    if (cur.kind === 'jsonl') {
      const lines = text.split('\n').filter((l) => l.trim()).map((l) => stringifyNode(parseJson(l, { lenient: true })));
      ed.replaceAll(lines.join('\n') + '\n');
    } else {
      ed.replaceAll(stringifyNode(parseJson(text, { lenient: true }), { indent: indent() }));
    }
    done();
  } catch { toast(t('toast.cantRepair'), 'error'); }
}
export function escapeSel() {
  const s = ed.selection();
  const text = s.empty ? ed.text() : ed.state.sliceDoc(s.from, s.to);
  if (!text) return;
  const out = escapeText(text);
  if (s.empty) ed.replaceAll(out); else ed.replaceRange(s.from, s.to, out);
  done();
}
export function unescapeSel() {
  const s = ed.selection();
  const text = s.empty ? ed.text() : ed.state.sliceDoc(s.from, s.to);
  if (!text) return;
  try {
    const out = unescapeText(text);
    if (s.empty) ed.replaceAll(out); else ed.replaceRange(s.from, s.to, out);
    done();
  } catch { toast(t('toast.cantUnescape'), 'error'); }
}
export async function copyDoc() {
  const s = ed.selection();
  const text = s.empty ? ed.text() : ed.state.sliceDoc(s.from, s.to);
  if (!text) return;
  if (await copyText(text)) toast(t('toast.copied'), 'success'); else toast(t('toast.pasteFail'), 'warning');
}
export async function pasteDoc() {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return;
    ed.view.dispatch(ed.view.state.replaceSelection(text));
    ed.focus();
  } catch { toast(t('toast.pasteFail'), 'warning'); }
}
