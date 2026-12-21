import { createStore, reconcile } from "solid-js";
import { api, errorMessage, onTaskUpdate } from "../lib/tauri";
import type { Task } from "../lib/types";
import { toast } from "./toast";

export const [tasks, setTasks] = createStore<Task[]>([]);

function upsert(t: Task) {
  setTasks((list) => {
    const i = list.findIndex((x) => x.id === t.id);
    if (i >= 0) Object.assign(list[i]!, t);
    else list.push(t);
  });
}

export function replaceTasks(list: Task[]) {
  setTasks(reconcile(list, "id"));
}

export async function initQueue() {
  try {
    replaceTasks(await api.listTasks());
  } catch (e) {
    toast.error(errorMessage(e));
  }
  await onTaskUpdate((t) => {
    const prev = tasks.find((x) => x.id === t.id)?.status;
    upsert(t);
    if (prev && prev !== t.status && t.status === "failed") toast.error(`${t.sourceName}: ${t.error ?? "Failed"}`);
  });
}

export const isActive = (t: Task) => t.status === "pending" || t.status === "validating" || t.status === "processing";

export function overallProgress(list: Task[]): number | null {
  const active = list.filter((t) => isActive(t) || t.status === "completed");
  if (!list.some(isActive)) return null;
  if (!active.length) return 0;
  const sum = active.reduce((a, t) => a + (t.status === "completed" ? 100 : Math.max(0, t.progress)), 0);
  return sum / active.length;
}

export async function run<T>(p: Promise<T>): Promise<T | undefined> {
  try {
    return await p;
  } catch (e) {
    toast.error(errorMessage(e));
    return undefined;
  }
}
