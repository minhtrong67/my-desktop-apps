import { createSignal } from "solid-js";
import { api } from "../lib/tauri";
import type { CategoryCaps } from "../lib/types";

export const [capabilities, setCapabilities] = createSignal<CategoryCaps[]>([]);
let loaded = false;
export async function loadCaps() {
  if (loaded) return;
  try {
    setCapabilities(await api.capabilities());
    loaded = true;
  } catch { /* shown by pages when empty */ }
}
