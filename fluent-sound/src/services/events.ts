import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AppNotice, DeviceSnapshot, MicLevel, PeakUpdate, SessionSnapshot,
} from "../types";

type Off = () => void;

function on<T>(name: string, cb: (payload: T) => void): Off {
  let off: UnlistenFn | undefined;
  let cancelled = false;
  listen<T>(name, (e) => cb(e.payload)).then((u) => {
    if (cancelled) u();
    else off = u;
  });
  return () => {
    cancelled = true;
    off?.();
  };
}

export const events = {
  sessions: (cb: (s: SessionSnapshot) => void) => on("audio://sessions", cb),
  peaks: (cb: (p: PeakUpdate) => void) => on("audio://peaks", cb),
  devices: (cb: (d: DeviceSnapshot) => void) => on("audio://devices", cb),
  notice: (cb: (n: AppNotice) => void) => on("app://notice", cb),
  micLevel: (cb: (m: MicLevel) => void) => on("mic://level", cb),
  micStopped: (cb: (reason: string) => void) => on("mic://stopped", cb),
  eqStopped: (cb: (reason: string) => void) => on("eq://stopped", cb),
  navigate: (cb: (page: string) => void) => on("navigate", cb),
  windowVisible: (cb: (v: boolean) => void) => on("window://visible", cb),
  requestQuit: (cb: () => void) => on("request-quit", cb),
  updateProgress: (cb: (p: { downloaded: number; total: number | null; done: boolean }) => void) =>
    on("update://progress", cb),
};
