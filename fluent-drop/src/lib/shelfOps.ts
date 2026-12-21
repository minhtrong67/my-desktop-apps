import { api } from './api'
import { uid } from './files'
import type { Shelf, ShelfItem } from './types'

/** Adds dropped paths to a saved shelf (skips duplicates). Returns true when something was added. */
export async function addPathsToShelf(shelf: Shelf, paths: string[]): Promise<boolean> {
  const fresh = await api.loadShelf(shelf.id).catch(() => shelf)
  const infos = await api.statPaths(paths).catch(() => [])
  const have = new Set(fresh.items.map((i) => i.path).filter(Boolean))
  const add: ShelfItem[] = []
  for (const f of infos) {
    if (!f.exists || have.has(f.path)) continue
    have.add(f.path)
    add.push({ id: uid(), kind: f.isDir ? 'folder' : 'file', path: f.path, name: f.name, size: f.size, addedAt: Date.now() })
  }
  if (!add.length) return false
  await api.saveShelf({ ...fresh, items: [...fresh.items, ...add], updatedAt: Date.now() })
  return true
}

/** Removes items whose file no longer exists. Returns how many were removed. */
export async function removeMissing(shelf: Shelf): Promise<number> {
  const fresh = await api.loadShelf(shelf.id).catch(() => shelf)
  const withPath = fresh.items.filter((i) => i.path)
  if (!withPath.length) return 0
  const infos = await api.statPaths(withPath.map((i) => i.path!)).catch(() => [])
  const gone = new Set<string>()
  withPath.forEach((it, idx) => { if (infos[idx] && !infos[idx].exists) gone.add(it.id) })
  if (!gone.size) return 0
  await api.saveShelf({ ...fresh, items: fresh.items.filter((i) => !gone.has(i.id)), updatedAt: Date.now() })
  return gone.size
}
