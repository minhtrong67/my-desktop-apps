import { invoke } from '@tauri-apps/api/core'
import type { PathInfo, Settings, Shelf } from './types'

export const api = {
  getSettings: () => invoke<Settings>('get_settings'),
  setSettings: (settings: Settings) => invoke<void>('set_settings', { settings }),
  platform: () => invoke<{ win11: boolean }>('get_platform_info'),
  accent: () => invoke<string | null>('get_accent'),
  ready: () => invoke<void>('window_ready'),
  trayLanguage: (lang: string) => invoke<void>('set_tray_language', { lang }),
  openLibrary: () => invoke<void>('open_library'),
  quit: () => invoke<void>('quit_app'),

  listShelves: () => invoke<Shelf[]>('list_shelves'),
  loadShelf: (id: string) => invoke<Shelf>('load_shelf', { id }),
  saveShelf: (shelf: Shelf) => invoke<void>('save_shelf', { shelf }),
  openShelf: (id?: string) => invoke<string>('open_shelf', { id: id ?? null }),
  deleteShelf: (id: string) => invoke<void>('delete_shelf', { id }),
  closeShelf: (id: string) => invoke<void>('close_shelf', { id }),

  statPaths: (paths: string[]) => invoke<PathInfo[]>('stat_paths', { paths }),
  openPath: (path: string) => invoke<void>('open_path', { path }),
  revealPath: (path: string) => invoke<void>('reveal_path', { path }),
  openUrl: (url: string) => invoke<void>('open_url', { url }),
  dragIcon: () => invoke<string>('drag_icon'),
  exportItem: (kind: 'url' | 'text', name: string, value: string) =>
    invoke<string>('export_item', { kind, name, value }),
  saveClipImage: (bytes: Uint8Array, ext: string) =>
    invoke<string>('save_clip_image', bytes, { headers: { 'x-ext': ext } }),
  deleteManaged: (path: string) => invoke<void>('delete_managed', { path }),
}
