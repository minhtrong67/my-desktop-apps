import { createStore } from "solid-js";

export interface ToastItem {
  id: number;
  kind: "info" | "success" | "error";
  text: string;
}
export const [toasts, setToasts] = createStore<ToastItem[]>([]);
let seq = 0;

function push(kind: ToastItem["kind"], text: string, ms = 3500) {
  const id = ++seq;
  setToasts((l) => {
    l.push({ id, kind, text });
    if (l.length > 4) l.shift();
  });
  setTimeout(() => dismiss(id), ms);
}
export function dismiss(id: number) {
  setToasts((l) => l.filter((t) => t.id !== id));
}
export const toast = {
  info: (t: string) => push("info", t),
  success: (t: string) => push("success", t),
  error: (t: string) => push("error", t, 6000),
};
