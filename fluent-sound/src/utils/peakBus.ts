// High-frequency peak levels bypass Solid's reactive graph: meters subscribe to a plain
// pub/sub and write straight to the DOM, so 20–30 updates/s never re-render components.

type Listener = (peak: number) => void;

const listeners = new Map<string, Set<Listener>>();
const latest = new Map<string, number>();

export const peakBus = {
  subscribe(id: string, cb: Listener): () => void {
    let set = listeners.get(id);
    if (!set) listeners.set(id, (set = new Set()));
    set.add(cb);
    cb(latest.get(id) ?? 0);
    return () => {
      set!.delete(cb);
      if (set!.size === 0) listeners.delete(id);
    };
  },
  publish(entries: [string, number][]) {
    const seen = new Set<string>();
    for (const [id, p] of entries) {
      seen.add(id);
      latest.set(id, p);
      listeners.get(id)?.forEach((cb) => cb(p));
    }
    // Anything that stopped reporting is silent.
    for (const [id, set] of listeners) {
      if (!seen.has(id) && (latest.get(id) ?? 0) !== 0) {
        latest.set(id, 0);
        set.forEach((cb) => cb(0));
      }
    }
  },
};
