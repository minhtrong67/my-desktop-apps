import { useSyncExternalStore } from 'react'

/** Tiny persistent store (localStorage) with a React hook. Only keys present in `defaults` are kept. */
export function createStore<T extends object>(key: string, defaults: T) {
  let state: T = { ...defaults }
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<T>
      for (const k of Object.keys(defaults) as (keyof T)[]) if (saved[k] !== undefined) state[k] = saved[k] as T[keyof T]
    }
  } catch { /* ignore corrupt data */ }
  const subs = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const persist = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(state)) } catch { /* storage full */ }
    }, 200)
  }
  const get = () => state
  const set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
    subs.forEach((f) => f())
    persist()
  }
  const reset = () => set({ ...defaults })
  const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
  const use = () => useSyncExternalStore(subscribe, get, get)
  return { get, set, reset, use, subscribe }
}
