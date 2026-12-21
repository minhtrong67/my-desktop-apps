import { createStore, reconcile } from "solid-js";
import { api, errorMessage, onComponentProgress } from "../lib/tauri";
import type { ComponentInfo } from "../lib/types";
import { toast } from "./toast";

export const [components, setComponents] = createStore<ComponentInfo[]>([]);
export const [installs, setInstalls] = createStore<Record<string, { stage: string; progress: number; running: boolean; error: string | null }>>({});

export const installed = (id: string) => components.find((c) => c.id === id)?.installed ?? false;
export const info = (id: string) => components.find((c) => c.id === id);

export async function refreshComponents() {
  try {
    setComponents(reconcile(await api.componentsStatus(), "id"));
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

export async function initComponents() {
  await refreshComponents();
  await onComponentProgress((e) => {
    setInstalls((s) => {
      s[e.id] = { stage: e.stage, progress: e.progress, running: !e.done, error: e.done ? e.error : null };
    });
    if (e.done) {
      refreshComponents();
      if (!e.error) toast.success(`${e.id === "ffmpeg" ? "FFmpeg" : "LibreOffice"}: ${e.stage}`);
      else if (e.error !== "Cancelled") toast.error(e.error);
    }
  });
}

export async function installComponent(id: string) {
  setInstalls((s) => { s[id] = { stage: "Starting", progress: -1, running: true, error: null }; });
  try {
    await api.installComponent(id);
  } catch (e) {
    setInstalls((s) => { s[id] = { stage: "Failed", progress: 0, running: false, error: errorMessage(e) }; });
    toast.error(errorMessage(e));
  }
}

export const cancelInstall = (id: string) => api.cancelInstall(id).catch(() => {});
