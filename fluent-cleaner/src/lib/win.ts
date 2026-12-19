import { getCurrentWindow, Effect, LogicalSize } from "@tauri-apps/api/window";

export type Backdrop = "mica" | "micaAlt" | "acrylic" | "smoke";

const inTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const guard = async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
  if (!inTauri()) return undefined;
  try {
    return await fn();
  } catch {
    return undefined;
  }
};

/** Applies a system backdrop. Resolves false when Windows cannot show it (for example Mica on Windows 10). */
export async function applyBackdrop(kind: Backdrop, dark: boolean): Promise<boolean> {
  if (!inTauri()) return true;
  const win = getCurrentWindow();
  try {
    if (kind === "smoke") {
      await win.clearEffects();
      return true;
    }
    const effect = kind === "mica" ? Effect.Mica : kind === "micaAlt" ? Effect.Tabbed : Effect.Acrylic;
    await win.setEffects({
      effects: [effect],
      color: kind === "acrylic" ? (dark ? [32, 32, 32, 150] : [243, 243, 243, 150]) : undefined,
    });
    return true;
  } catch {
    return false;
  }
}

export const setWindowTheme = (theme: "light" | "dark" | null) => guard(() => getCurrentWindow().setTheme(theme));
export const minimize = () => guard(() => getCurrentWindow().minimize());
export const toggleMaximize = () => guard(() => getCurrentWindow().toggleMaximize());
export const closeWindow = () => guard(() => getCurrentWindow().close());
export const isMaximized = async () => (await guard(() => getCurrentWindow().isMaximized())) ?? false;
export const showWindow = () => guard(() => getCurrentWindow().show());

export async function onResize(fn: () => void): Promise<() => void> {
  if (!inTauri()) return () => {};
  try {
    return await getCurrentWindow().onResized(fn);
  } catch {
    return () => {};
  }
}

export async function restoreWindow(opts: { maximized: boolean; size: { w: number; h: number } | null }) {
  await guard(async () => {
    const win = getCurrentWindow();
    if (opts.maximized) {
      await win.maximize();
    } else if (opts.size) {
      await win.setSize(new LogicalSize(opts.size.w, opts.size.h));
      await win.center();
    }
  });
}
