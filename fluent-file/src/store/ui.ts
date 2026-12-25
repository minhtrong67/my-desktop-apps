import { create } from 'zustand';
import type { IconType } from '../lib/icons';
import { t } from '../lib/i18n';

/* ----------------------------------------------------------------- errors and dialogs */
type ToastKind = 'info' | 'success' | 'warning' | 'error';

/* ------------------------------------------------------------------- menu */
export interface MenuItem {
  label?: string; icon?: IconType; kbd?: string; check?: boolean; disabled?: boolean; danger?: boolean;
  sep?: boolean; items?: MenuItem[]; run?: () => void; swatch?: string;
  /** real program icon (url); replaces `icon` */
  img?: string;
  /** a row of icon-only quick actions (cut / copy / rename / delete) */
  row?: MenuItem[];
}

/* ----------------------------------------------------------------- dialogs */
type Tone = 'primary' | 'tonal' | 'text' | 'danger' | 'success';
interface DialogButton { id: string; label: string; icon?: IconType; tone: Tone }
interface DialogSpec {
  kind: 'confirm' | 'prompt';
  title: string; message?: string; icon?: IconType; tone?: 'info' | 'warning' | 'danger';
  buttons: DialogButton[];
  input?: { label: string; value: string };
  resolve: (v: { id: string; value?: string }) => void;
}

export type ModalName = 'settings' | 'about' | 'props' | 'search' | 'palette' | 'lightbox' | 'viewer' | 'rename' | 'folderStyle' | 'shortcuts';
interface OpState { title: string; name: string; done: number; total: number; visible: boolean; /** scan | copy | move | clean */ phase?: string; itemsDone?: number; itemsTotal?: number; /** shown as a dialog in the middle of the window */ modal?: boolean; onCancel?: () => void }

interface UI {
  /** true while the window is hidden in the system tray: the interface is unmounted to save memory */
  asleep: boolean;
  menu: { x: number; y: number; alignRight?: number; items: MenuItem[] } | null;
  dialog: DialogSpec | null;
  modals: Partial<Record<ModalName, unknown>>;
  op: OpState | null;
  loading: number;
  dragging: { paths: string[]; x: number; y: number; copy: boolean; target?: string } | null;
  extDrop: { active: boolean };
  settingsPanel: string;
}
export const useUI = create<UI>(() => ({
  asleep: false, menu: null, dialog: null, modals: {}, op: null, loading: 0, dragging: null, extDrop: { active: false }, settingsPanel: 'appearance'
}));
const set = useUI.setState;
const get = useUI.getState;

/** There are no toasts. The one thing the user must always see is a failure, so errors open a small dialog; everything else stays quiet. */
export function toast(msg: string, kind: ToastKind = 'info') {
  if (kind !== 'error') return;
  void dialog({ kind: 'confirm', title: t('common.error'), message: msg, tone: 'danger', buttons: [{ id: 'ok', label: t('common.ok'), tone: 'primary' }] });
}

/** alignRight: x of the anchor's right edge - when the menu would overflow the window it opens right-aligned to it. */
export const showMenu = (items: MenuItem[], x: number, y: number, alignRight?: number) => set({ menu: { items, x, y, alignRight } });
export const closeMenu = () => { if (get().menu) set({ menu: null }); };

export const openModal = (name: ModalName, payload: unknown = true) => set((s) => ({ modals: { ...s.modals, [name]: payload } }));
export const closeModal = (name: ModalName) => set((s) => { const m = { ...s.modals }; delete m[name]; return { modals: m }; });
export const isModalOpen = () => Object.keys(get().modals).length > 0 || !!get().dialog;

export function dialog(spec: Omit<DialogSpec, 'resolve'>): Promise<{ id: string; value?: string }> {
  return new Promise((resolve) => set({ dialog: { ...spec, resolve } }));
}
export const closeDialog = (r: { id: string; value?: string }) => {
  const d = get().dialog;
  if (!d) return;
  set({ dialog: null });
  d.resolve(r);
};

export function setLoading(on: boolean) { set((s) => ({ loading: Math.max(0, s.loading + (on ? 1 : -1)) })); }
export const setOp = (op: OpState | null) => set({ op });
export const patchOp = (p: Partial<OpState>) => set((s) => (s.op ? { op: { ...s.op, ...p } } : s));
