import { api, type Endpoint } from "./api";
import { createStore } from "./store";

export const scanStore = createStore({
  endpoints: [] as Endpoint[],
  loaded: false,
  error: null as string | null,
  scanning: false,
});

/** Separate store so the "updated at" label re-renders alone on every poll. */
export const tickStore = createStore({ updatedAt: 0 });

export const envStore = createStore({ elevated: false, loaded: false });

let hash: string | null = null;
let timer: number | undefined;
let busy = false;
let again = false;
let started = false;
let opts = { includeConnections: false, intervalMs: 3000, auto: true };

async function run(manual = false) {
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  if (manual) scanStore.set({ scanning: true });
  try {
    const r = await api.scan(opts.includeConnections, manual ? null : hash);
    hash = r.hash;
    if (!r.unchanged) scanStore.set({ endpoints: r.endpoints, loaded: true, error: null, scanning: false });
    else if (manual || scanStore.get().scanning || scanStore.get().error) scanStore.set({ scanning: false, error: null });
    tickStore.set({ updatedAt: Date.now() });
  } catch (e) {
    scanStore.set({ error: String(e), scanning: false, loaded: true });
  } finally {
    busy = false;
    if (again) {
      again = false;
      void run();
    } else schedule();
  }
}

function schedule() {
  window.clearTimeout(timer);
  if (!opts.auto || opts.intervalMs <= 0 || document.hidden) return;
  timer = window.setTimeout(() => void run(), opts.intervalMs);
}

export function configureScanner(o: { includeConnections: boolean; intervalMs: number; auto: boolean }) {
  const connChanged = o.includeConnections !== opts.includeConnections;
  opts = o;
  if (!started) {
    started = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) window.clearTimeout(timer);
      else void run();
    });
    void run();
  } else if (connChanged) {
    hash = null;
    void run();
  } else schedule();
}

export const refresh = () => run(true);

export async function loadEnv() {
  envStore.set({ elevated: await api.isElevated().catch(() => false), loaded: true });
}
