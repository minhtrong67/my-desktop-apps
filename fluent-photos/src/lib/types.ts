export interface Entry {
  path: string;
  name: string;
  size: number;
  mtime: number;
  folder: string;
}
export interface Opened {
  dir: string;
  entries: Entry[];
  current: string | null;
}
export interface ExifInfo {
  make?: string; model?: string; lens?: string; iso?: string; f_number?: string; exposure?: string;
  focal?: string; date?: string; software?: string; width?: string; height?: string; lat?: number; lon?: number;
}
export type ThemeMode = "system" | "light" | "dark";
export type FontSize = "sm" | "md" | "lg";
/** Window backdrop material. mica-alt is the Windows 11 "Mica Alt" (tabbed) backdrop; smoke is a dark translucent layer. */
export type Material = "mica" | "mica-alt" | "acrylic" | "smoke";
/** What is really on screen: a material, or solid colors when Windows cannot draw the chosen one. */
export type EffectiveMaterial = Material | "none";
export type Lang = "system" | "vi" | "en";
export type SortKey = "date-desc" | "date-asc" | "name-asc" | "name-desc" | "size-desc" | "size-asc";
export type View = "gallery" | "viewer" | "editor";
export type Scope = { kind: "all" } | { kind: "fav" } | { kind: "albums" } | { kind: "album"; id: string };
