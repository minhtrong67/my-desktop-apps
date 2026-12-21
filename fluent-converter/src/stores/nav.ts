import { createSignal } from "solid-js";
import {
  LayoutDashboard, Layers, Image as ImageIcon, Film, Music, FileText, Braces, Wrench,
  ListChecks, History, SlidersHorizontal, Settings as Cog,
} from "lucide";
import type { IconNode } from "lucide";

export type PageId =
  | "overview" | "all" | "image" | "video" | "audio" | "document" | "data"
  | "utilities" | "queue" | "history" | "presets" | "settings";

export interface NavItem { id: PageId; icon: IconNode; group: "workspace" | "library" | "app" }

export const navItems: NavItem[] = [
  { id: "overview", icon: LayoutDashboard, group: "workspace" },
  { id: "all", icon: Layers, group: "workspace" },
  { id: "image", icon: ImageIcon, group: "workspace" },
  { id: "video", icon: Film, group: "workspace" },
  { id: "audio", icon: Music, group: "workspace" },
  { id: "document", icon: FileText, group: "workspace" },
  { id: "data", icon: Braces, group: "workspace" },
  { id: "utilities", icon: Wrench, group: "workspace" },
  { id: "queue", icon: ListChecks, group: "library" },
  { id: "history", icon: History, group: "library" },
  { id: "presets", icon: SlidersHorizontal, group: "library" },
  { id: "settings", icon: Cog, group: "app" },
];

export type SettingsTab = "appearance" | "general" | "conversion" | "components" | "storage" | "advanced" | "about";
export const [settingsTab, setSettingsTab] = createSignal<SettingsTab>("appearance");
/** Open Settings on the Components tab. */
export function goComponents() {
  setSettingsTab("components");
  setPage("settings");
}

export const [page, setPage] = createSignal<PageId>("overview");
/** Files handed to a converter page (from drag & drop on another page, history, etc.). */
export const [pendingFiles, setPendingFiles] = createSignal<{ page: PageId; paths: string[] } | null>(null);
/** Preset to apply when a converter page opens. */
export const [pendingPreset, setPendingPreset] = createSignal<number | null>(null);

export function go(id: PageId, paths?: string[]) {
  if (paths?.length) setPendingFiles({ page: id, paths });
  setPage(id);
}

/** Active page registers a handler for files dropped on the window. */
let dropHandler: ((paths: string[]) => void) | null = null;
export const registerDrop = (fn: ((paths: string[]) => void) | null) => { dropHandler = fn; };
export const dispatchDrop = (paths: string[]) => dropHandler?.(paths);
