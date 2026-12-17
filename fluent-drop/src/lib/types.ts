export type Language = 'system' | 'en' | 'vi'
export type Theme = 'system' | 'light' | 'dark'
export type TextSize = 'small' | 'medium' | 'large'
export type WindowMode = 'remember' | 'maximized'
export type Sensitivity = 'low' | 'medium' | 'high'

export interface Settings {
  language: Language
  theme: Theme
  accentAuto: boolean
  accent: string
  textSize: TextSize
  windowMode: WindowMode
  shakeEnabled: boolean
  shakeSensitivity: Sensitivity
  shakeOnlyWhileDragging: boolean
  shelfOnTop: boolean
  removeAfterDrag: boolean
  keepClosedShelves: boolean
  runInBackground: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'system',
  theme: 'system',
  accentAuto: true,
  accent: '#0078D7',
  textSize: 'medium',
  windowMode: 'remember',
  shakeEnabled: true,
  shakeSensitivity: 'medium',
  shakeOnlyWhileDragging: true,
  shelfOnTop: true,
  removeAfterDrag: false,
  keepClosedShelves: true,
  runInBackground: true,
}

export type ItemKind = 'file' | 'folder' | 'url' | 'text'

export interface ShelfItem {
  id: string
  kind: ItemKind
  /** file / folder path */
  path?: string
  /** link or text content */
  value?: string
  name: string
  size?: number
  /** file owned by the app (pasted image) */
  managed?: boolean
  addedAt: number
}

export interface Shelf {
  id: string
  name: string
  color: string | null
  items: ShelfItem[]
  createdAt: number
  updatedAt: number
  onTop?: boolean
  /** made by a shake; dropped when closed untouched */
  temp?: boolean
  /** only set by the library listing */
  open?: boolean
}

export interface PathInfo {
  path: string
  name: string
  exists: boolean
  isDir: boolean
  size: number
  modified: number
}
