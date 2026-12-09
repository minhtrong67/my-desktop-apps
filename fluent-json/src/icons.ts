import {
  createElement, Settings, FileJson, FolderOpen, Save, Plus, X, Search, GitCompareArrows, ArrowRightLeft, ShieldCheck,
  WrapText, Wand2, ArrowDownAZ, ArrowUpAZ, ListTree, Copy, ChevronRight, History, Braces, Minimize2, FoldVertical, UnfoldVertical, CircleCheck, CircleAlert, Info, Undo2, Redo2, ClipboardPaste, Languages, Palette, Monitor, Sun, Moon, AppWindow, Trash2, Pencil, Quote, Eraser, Columns2, Code, Check, Wrench, Play,
  SquareCode, ChartNoAxesColumn, ArrowUpDown, FilePlus, Upload, Sparkles, Heart, RotateCcw, SaveAll, Ellipsis,
  TriangleAlert, FileText, ListFilter, ChevronsUpDown, ChevronsDownUp, Target, Link, Layers, ArrowUp, Power, Command, ListPlus, CornerDownLeft, Menu, Blend,
} from 'lucide';

const MAP = {
  warn: TriangleAlert, settings: Settings, file: FileJson, open: FolderOpen, save: Save, plus: Plus, close: X, search: Search, compare: GitCompareArrows, convert: ArrowRightLeft, schema: ShieldCheck, wrap: WrapText, wand: Wand2, sortAsc: ArrowDownAZ,
  sortDesc: ArrowUpAZ, tree: ListTree, copy: Copy, chevron: ChevronRight, history: History, braces: Braces,
  minify: Minimize2, fold: FoldVertical, unfold: UnfoldVertical, ok: CircleCheck, error: CircleAlert, info: Info,
  undo: Undo2, redo: Redo2, paste: ClipboardPaste, language: Languages, palette: Palette, monitor: Monitor, sun: Sun,
  moon: Moon, window: AppWindow, trash: Trash2, edit: Pencil, quote: Quote, eraser: Eraser, split: Columns2, code: Code, check: Check,
  tool: Wrench, play: Play, query: SquareCode, stats: ChartNoAxesColumn, updown: ArrowUpDown,
  filePlus: FilePlus, upload: Upload, sparkles: Sparkles, heart: Heart, reset: RotateCcw, saveAll: SaveAll,
  more: Ellipsis, text: FileText, filter: ListFilter, expandAll: ChevronsUpDown, collapseAll: ChevronsDownUp,
  target: Target, link: Link, layers: Layers, up: ArrowUp, power: Power, command: Command, listPlus: ListPlus, enter: CornerDownLeft, menu: Menu, blend: Blend,
} as const;

export type IconName = keyof typeof MAP;
const cache = new Map<string, string>();

export function icon(name: IconName, cls = ''): string {
  const k = name + cls;
  let s = cache.get(k);
  if (!s) {
    const el = createElement(MAP[name]);
    el.removeAttribute('width'); el.removeAttribute('height');
    el.setAttribute('class', ('ic ' + cls).trim());
    el.setAttribute('aria-hidden', 'true');
    s = el.outerHTML;
    cache.set(k, s);
  }
  return s;
}

/** Replace <i data-icon="name"> placeholders in static markup. */
export function hydrateIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('i[data-icon]').forEach((i) => {
    i.outerHTML = icon(i.dataset.icon as IconName, i.dataset.cls ?? '');
  });
}
