import { create } from 'zustand';
import { api } from './api';
import { fmtDate } from './format';
import { extOf, parentOf } from './paths';
import { previewKind } from './fileTypes';
import { typeLabel } from './view';
import type { Entry } from './types';
import type { ColId } from '../store/settings';

/** Windows attribute flags as letters, like `attrib`: R read-only, H hidden, S system, A archive, L link */
const attrsText = (a: number) => (a & 1 ? 'R' : '') + (a & 2 ? 'H' : '') + (a & 4 ? 'S' : '') + (a & 32 && !(a & 16) ? 'A' : '') + (a & 1024 ? 'L' : '');

/** pictures whose width and height are looked up for the Dimensions column, filled in the background */
export const useDims = create<{ map: Record<string, string> }>(() => ({ map: {} }));
const asked = new Set<string>();
export function ensureDims(list: Entry[]) {
  const want = list.filter((e) => previewKind(e) === 'img' && !asked.has(e.path)).slice(0, 120);
  if (!want.length) return;
  want.forEach((e) => asked.add(e.path));
  void api.imageDims(want.map((e) => e.path)).then((r) => {
    const add: Record<string, string> = {}; r.forEach((d, i) => { if (d) add[want[i].path] = `${d[0]} × ${d[1]}`; });
    if (Object.keys(add).length) useDims.setState((s) => ({ map: { ...s.map, ...add } }));
  }).catch(() => {});
}

/** text of a column for an entry (used by the rows and by "auto fit"); Name, Size (folders) and Tags are drawn by the list itself */
export function cellText(e: Entry, col: ColId, lang: string): string {
  switch (col) {
    case 'modified': return fmtDate(e.modified, lang);
    case 'created': return fmtDate(e.created, lang);
    case 'accessed': return fmtDate(e.accessed, lang);
    case 'ext': return e.isDir ? '' : extOf(e.name).toUpperCase();
    case 'attrs': return attrsText(e.attrs);
    case 'path': return parentOf(e.path) || '';
    case 'dims': return useDims.getState().map[e.path] ?? '';
    default: return typeLabel(e, lang);
  }
}
