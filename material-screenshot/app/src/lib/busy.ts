import { useSyncExternalStore } from 'react'

/** Global "something is loading" state: drives the top loading bar and the status text (kept out of the editor so it never repaints the canvas). */
let state = { count: 0, label: '' }
const subs = new Set<() => void>()
const set = (s: typeof state) => { state = s; subs.forEach((f) => f()) }

export const useBusy = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)

/** Runs `job` while showing the loading state. Overlapping jobs are counted. */
export async function withBusy<T>(label: string, job: () => Promise<T>): Promise<T> {
  set({ count: state.count + 1, label })
  try { return await job() } finally { set({ count: Math.max(0, state.count - 1), label: state.count <= 1 ? '' : state.label }) }
}
