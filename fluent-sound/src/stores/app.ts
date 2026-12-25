import { createEffect, createMemo, createSignal, createStore, onSettled, reconcile } from "solid-js";

import { call } from "../services/ipc";
import { audioService } from "../services/audioService";
import { deviceService } from "../services/deviceService";
import { errorMessage } from "../services/ipc";
import { events } from "../services/events";
import { routingService } from "../services/routingService";
import { settingsService, type SettingsPatch } from "../services/settingsService";
import { updaterService } from "../services/updaterService";
import type {
  AppAudio, AppInfo, AppSettings, AudioDevice, DeviceSnapshot, PageId, Preferences,
  RoutingCapability, SessionSnapshot,
} from "../types";
import { peakBus } from "../utils/peakBus";
import { throttle } from "../utils/throttle";
import { DEFAULT_SETTINGS } from "./defaults";

export type ToastKind = "success" | "error" | "warning" | "info";
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

const PAGES: PageId[] = ["routing", "devices", "microphone", "sessions", "settings"];

function isPage(v: string): v is PageId {
  return (PAGES as string[]).includes(v);
}

function applyNested<T extends object>(target: T, patch: Record<string, unknown>) {
  const t = target as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    const cur = t[k];
    if (v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object") {
      Object.assign(cur as object, v);
    } else {
      t[k] = v;
    }
  }
}

/** All application state. Created once, inside the root component, and shared through context. */
export function createAppStore() {
  const [settings, setSettings] = createStore<AppSettings>(structuredClone(DEFAULT_SETTINGS));
  const [devices, setDevices] = createStore<DeviceSnapshot>({ playback: [], recording: [] });
  const [sessions, setSessions] = createStore<SessionSnapshot>({ render: [], capture: [] });
  const [prefs, setPrefs] = createStore<Preferences>({ routes: [], volumes: {}, knownDevices: [], eqPresets: [] });
  const [busy, setBusy] = createStore<Record<string, boolean>>({});

  const [ready, setReady] = createSignal(false);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [page, setPageSignal] = createSignal<PageId>("routing");
  const [search, setSearch] = createSignal("");
  const [toasts, setToasts] = createSignal<Toast[]>([]);
  const [routingCap, setRoutingCap] = createSignal<RoutingCapability | null>(null);
  const [routeError, setRouteError] = createSignal<string | null>(null);
  const [info, setInfo] = createSignal<AppInfo | null>(null);
  const [windowVisible, setWindowVisible] = createSignal(true);
  const [eqOpen, setEqOpen] = createSignal(false);
  const [quitOpen, setQuitOpen] = createSignal(false);
  const [refreshing, setRefreshing] = createSignal(false);
  const [systemDark, setSystemDark] = createSignal(window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [systemAccent, setSystemAccent] = createSignal<string | null>(null);
  // Fluent NavigationView behaviour: compact pane on narrow windows, toggle expands it temporarily.
  const narrowQuery = window.matchMedia("(max-width: 1019px)");
  const [narrow, setNarrow] = createSignal(narrowQuery.matches);
  const [paneOpen, setPaneOpen] = createSignal(false);
  const navCollapsed = createMemo(() => (narrow() ? !paneOpen() : settings.sidebarCollapsed));

  // ───────────── toasts (short, deduplicated, pause on hover) ─────────────
  let toastId = 0;
  const timers = new Map<number, number>();
  const TTL: Record<ToastKind, number> = { success: 2500, info: 3000, warning: 4000, error: 5000 };
  function arm(id: number, ms: number) {
    window.clearTimeout(timers.get(id));
    timers.set(id, window.setTimeout(() => dismissToast(id), ms));
  }
  function toast(kind: ToastKind, title: string, message?: string) {
    const same = toasts().find((t) => t.title === title && t.message === message);
    if (same) {
      arm(same.id, TTL[kind]);
      return;
    }
    const id = ++toastId;
    setToasts((t) => [...t.slice(-2), { id, kind, title, message }]);
    arm(id, TTL[kind]);
  }
  function dismissToast(id: number) {
    window.clearTimeout(timers.get(id));
    timers.delete(id);
    setToasts((t) => t.filter((x) => x.id !== id));
  }
  const holdToast = (id: number) => window.clearTimeout(timers.get(id));
  const releaseToast = (id: number) => arm(id, 1500);
  const notify = (kind: "routingSuccess" | "routingFailure") =>
    settings.notifications.enabled && settings.notifications[kind];

  // ───────────── applying backend data ─────────────
  function applyDevices(d: DeviceSnapshot) {
    setDevices((s) => {
      reconcile(d.playback, "id")(s.playback);
      reconcile(d.recording, "id")(s.recording);
    });
  }
  function applySessions(d: SessionSnapshot) {
    setSessions((s) => {
      reconcile(d.render, "id")(s.render);
      reconcile(d.capture, "id")(s.capture);
    });
  }
  async function resyncSessions() {
    applySessions(await audioService.sessions());
  }

  async function loadAll() {
    try {
      const [s, d, ss, cap, inf, p] = await Promise.all([
        settingsService.get(),
        deviceService.all(),
        audioService.sessions(),
        routingService.capability(),
        settingsService.info(),
        settingsService.preferences(),
      ]);
      setSettings(() => s);
      applyDevices(d);
      applySessions(ss);
      setRoutingCap(cap);
      setInfo(inf);
      setPrefs(() => p);
      if (s.restoreLayout && isPage(s.lastPage)) setPageSignal(s.lastPage);
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally {
      setReady(true);
    }
    settingsService.systemAccent().then(setSystemAccent).catch(() => {});
    // Quiet background check; errors (offline, no release yet) are only shown on a manual check.
    if (settings.autoCheckUpdates && settings.updateRepo) {
      updaterService
        .check()
        .then((u) => u.available && toast("info", "Update available", `Version ${u.latestVersion}. See Settings.`))
        .catch(() => {});
    }
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const [d, ss] = await Promise.all([deviceService.refresh(), audioService.sessions()]);
      applyDevices(d);
      applySessions(ss);
      setLoadError(null);
    } catch (e) {
      toast("error", "Refresh failed", errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }

  // ───────────── settings ─────────────
  async function updateSettings(patch: SettingsPatch) {
    setSettings((s) => applyNested(s, patch as Record<string, unknown>)); // instant UI feedback
    try {
      const saved = await settingsService.update(patch);
      setSettings(() => saved);
    } catch (e) {
      toast("error", "Settings not saved", errorMessage(e));
      settingsService.get().then((s) => setSettings(() => s)).catch(() => {});
    }
  }
  function toggleNav() {
    if (narrow()) setPaneOpen((v) => !v);
    else updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
  }
  function setPage(p: PageId) {
    setPageSignal(p);
    setSearch("");
    if (settings.lastPage !== p) updateSettings({ lastPage: p });
  }

  // ───────────── per-app volume / mute (values shown are read back from Windows) ─────────────
  function patchApp(id: string, f: (a: AppAudio) => void) {
    setSessions((s) => {
      const a = s.render.find((x) => x.id === id) ?? s.capture.find((x) => x.id === id);
      if (a) f(a);
    });
  }

  const volumeSenders = new Map<string, ReturnType<typeof throttle<[string[], string, number]>>>();
  function setAppVolume(app: AppAudio, value: number) {
    let send = volumeSenders.get(app.id);
    const id = app.id;
    if (!send) {
      send = throttle((ids: string[], exeKey: string, v: number) => {
        audioService
          .setVolume(ids, exeKey, v)
          .then((confirmed) => patchApp(id, (a) => { a.volume = confirmed; }))
          .catch((e) => {
            toast("error", "Volume unchanged", errorMessage(e));
            resyncSessions().catch(() => {});
          });
      }, 45);
      volumeSenders.set(app.id, send);
    }
    send(app.sessions.map((s) => s.id), app.exeKey, value);
  }

  async function setAppMute(app: AppAudio, muted: boolean) {
    try {
      const confirmed = await audioService.setMute(app.sessions.map((s) => s.id), app.exeKey, muted);
      patchApp(app.id, (a) => {
        a.muted = confirmed;
        a.state = confirmed ? "muted" : a.sessions.some((x) => x.state === "active") ? "active" : "inactive";
      });
    } catch (e) {
      toast("error", muted ? "Mute failed" : "Unmute failed", errorMessage(e));
      resyncSessions().catch(() => {});
    }
  }

  async function muteAll(muted: boolean) {
    const targets = sessions.render.filter((a) => a.muted !== muted);
    if (targets.length === 0) return;
    const results = await Promise.allSettled(
      targets.map((a) => audioService.setMute(a.sessions.map((s) => s.id), a.exeKey, muted)),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    await resyncSessions().catch(() => {});
    if (failed) toast("warning", `${failed} app${failed > 1 ? "s" : ""} not ${muted ? "muted" : "unmuted"}`);
  }

  // ───────────── routing (success is only shown after the backend confirms it) ─────────────
  async function routeApp(app: AppAudio, deviceId: string) {
    if (busy[app.id]) return;
    if (!routingCap()?.supported) {
      const msg = routingCap()?.detail ?? "Per-app routing is not available.";
      setRouteError(msg);
      if (notify("routingFailure")) toast("error", "Routing unavailable", msg);
      return;
    }
    if (deviceId && app.deviceId.toLowerCase() === deviceId.toLowerCase() && app.routed) {
      toast("info", "Already routed", `${app.name} is on that device.`);
      return;
    }
    setBusy((b) => { b[app.id] = true; });
    setRouteError(null);
    try {
      const r = await routingService.route({ exeKey: app.exeKey, appName: app.name, pids: app.pids, deviceId });
      await resyncSessions().catch(() => {});
      settingsService.preferences().then((p) => setPrefs(() => p)).catch(() => {});
      if (notify("routingSuccess")) {
        const to = deviceId ? devices.playback.find((d) => d.id === deviceId)?.name : "Windows default";
        if (r.moved) toast("success", "Routed", `${app.name} → ${to}`);
        else toast("warning", "Saved", r.message);
      }
    } catch (e) {
      const msg = errorMessage(e);
      setRouteError(`${app.name}: ${msg}`);
      if (notify("routingFailure")) toast("error", "Routing failed", msg);
      resyncSessions().catch(() => {});
    } finally {
      setBusy((b) => { delete b[app.id]; });
    }
  }

  async function resetRouting() {
    try {
      await routingService.resetAll();
      await resyncSessions().catch(() => {});
      settingsService.preferences().then((p) => setPrefs(() => p)).catch(() => {});
      toast("success", "Routing reset", "Apps follow the default device.");
    } catch (e) {
      toast("error", "Reset failed", errorMessage(e));
    }
  }

  // ───────────── devices ─────────────
  function patchDevice(id: string, f: (d: AudioDevice) => void) {
    setDevices((s) => {
      const d = s.playback.find((x) => x.id === id) ?? s.recording.find((x) => x.id === id);
      if (d) f(d);
    });
  }
  const deviceVolumeSenders = new Map<string, ReturnType<typeof throttle<[number]>>>();
  function setDeviceVolume(d: AudioDevice, v: number) {
    let send = deviceVolumeSenders.get(d.id);
    if (!send) {
      send = throttle((value: number) => {
        deviceService
          .setVolume(d.id, value)
          .then((r) => patchDevice(d.id, (x) => { x.volume = r.volume; x.muted = r.muted; }))
          .catch((e) => toast("error", "Volume unchanged", errorMessage(e)));
      }, 45);
      deviceVolumeSenders.set(d.id, send);
    }
    send(v);
  }
  async function setDeviceMute(d: AudioDevice, muted: boolean) {
    try {
      const r = await deviceService.setMute(d.id, muted);
      patchDevice(d.id, (x) => { x.muted = r.muted; x.volume = r.volume; });
    } catch (e) {
      toast("error", "Mute failed", errorMessage(e));
    }
  }
  async function setDefaultDevice(d: AudioDevice, communications = false) {
    try {
      const snap = d.flow === "render"
        ? await deviceService.setDefaultPlayback(d.id, communications)
        : await deviceService.setDefaultRecording(d.id, communications);
      applyDevices(snap);
      toast("success", communications ? "Communications default set" : "Default device set", d.name);
    } catch (e) {
      toast("error", "Default not changed", errorMessage(e));
    }
  }
  async function forgetDevice(id: string) {
    try {
      const known = await deviceService.forget(id);
      setPrefs((p) => { p.knownDevices = known; });
      toast("success", "Removed", "Saved entry deleted.");
    } catch (e) {
      toast("error", "Remove failed", errorMessage(e));
    }
  }

  // ───────────── derived lists ─────────────
  const query = createMemo(() => search().trim().toLowerCase());
  const apps = createMemo(() =>
    sessions.render.filter((a) => {
      if (settings.activeOnly && a.state === "inactive") return false;
      const q = query();
      return !q || `${a.name} ${a.processName} ${a.pids.join(" ")} ${a.deviceName}`.toLowerCase().includes(q);
    }),
  );
  const playbackDevices = createMemo(() =>
    devices.playback.filter((d) => {
      if (settings.activeOnly && d.state !== "active") return false;
      const q = query();
      return !q || d.name.toLowerCase().includes(q);
    }),
  );
  const recordingDevices = createMemo(() =>
    devices.recording.filter((d) => {
      if (settings.activeOnly && d.state !== "active") return false;
      const q = query();
      return !q || d.name.toLowerCase().includes(q);
    }),
  );
  const routedCount = createMemo(() => {
    const m: Record<string, number> = {};
    for (const a of sessions.render) m[a.deviceId] = (m[a.deviceId] ?? 0) + 1;
    return m;
  });
  const effectiveDark = createMemo(() => settings.theme === "dark" || (settings.theme === "system" && systemDark()));
  const accentColor = createMemo(() => (settings.accent === "system" ? systemAccent() ?? "#0f6cbd" : settings.accent));

  /** The first paint is done: let Rust show the window (and open a page requested from the tray). */
  async function signalReady() {
    try {
      const requested = await call<string | null>("app_ready");
      if (requested === "quit") setQuitOpen(true);
      else if (requested && isPage(requested)) setPageSignal(requested);
    } catch {
      /* running outside Tauri (browser preview) */
    }
  }

  // ───────────── theme / density / visibility → DOM ─────────────
  createEffect(
    () => ({
      dark: effectiveDark(),
      accent: accentColor(),
      density: settings.density,
      mica: info()?.windowEffect ?? false,
      hidden: !windowVisible(),
    }),
    (v) => {
      const el = document.documentElement;
      el.dataset.theme = v.dark ? "dark" : "light";
      el.dataset.density = v.density;
      el.dataset.mica = v.mica ? "true" : "false";
      el.dataset.hidden = v.hidden ? "true" : "false";
      el.style.setProperty("--accent", v.accent);
    },
  );

  // ───────────── lifecycle: events in, cleanup out ─────────────
  onSettled(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onScheme);
    const onNarrow = (e: MediaQueryListEvent) => { setNarrow(e.matches); setPaneOpen(false); };
    narrowQuery.addEventListener("change", onNarrow);

    const offs = [
      events.sessions(applySessions),
      events.peaks((p) => peakBus.publish([...p.apps, ...p.devices])),
      events.devices(applyDevices),
      events.notice((n) => toast(n.kind === "deviceDisconnected" ? "warning" : "info", n.title, n.body)),
      events.navigate((p) => isPage(p) && setPageSignal(p)),
      events.windowVisible(setWindowVisible),
      events.requestQuit(() => setQuitOpen(true)),
    ];
    loadAll();
    return () => {
      mq.removeEventListener("change", onScheme);
      narrowQuery.removeEventListener("change", onNarrow);
      offs.forEach((o) => o());
    };
  });

  return {
    settings, devices, sessions, prefs, busy,
    ready, loadError, page, search, toasts, routingCap, routeError, info, windowVisible,
    eqOpen, quitOpen, refreshing, effectiveDark,
    apps, playbackDevices, recordingDevices, routedCount,
    setSearch, setEqOpen, setQuitOpen, setPrefs, setRouteError,
    navCollapsed, toggleNav, toast, dismissToast, holdToast, releaseToast, signalReady, refresh, updateSettings, setPage,
    setAppVolume, setAppMute, muteAll, routeApp, resetRouting,
    setDeviceVolume, setDeviceMute, setDefaultDevice, forgetDevice, resyncSessions, applyDevices,
  };
}

export type AppStore = ReturnType<typeof createAppStore>;
