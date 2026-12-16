// Talks to Tauri through the global object (app.withGlobalTauri = true).
// No @tauri-apps/* npm packages are needed, so versions can never drift from the Rust crates.

type Unlisten = () => void;

export interface AppWindow {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  isMaximized(): Promise<boolean>;
  onResized(cb: () => void): Promise<Unlisten>;
}

interface TauriGlobal {
  core: { invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> };
  event: { listen<T>(event: string, cb: (e: { payload: T }) => void): Promise<Unlisten> };
  window: { getCurrentWindow(): AppWindow };
  app: { getVersion(): Promise<string> };
}

declare global {
  interface Window {
    __TAURI__: TauriGlobal;
  }
}

export const invoke = <T,>(cmd: string, args?: Record<string, unknown>) =>
  window.__TAURI__.core.invoke<T>(cmd, args);

export const listen = <T,>(event: string, cb: (payload: T) => void) =>
  window.__TAURI__.event.listen<T>(event, (e) => cb(e.payload));

export const getAppWindow = () => window.__TAURI__.window.getCurrentWindow();
export const getVersion = () => window.__TAURI__.app.getVersion();
