import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { listen } from '@tauri-apps/api/event'
import { startDrag } from '@crabnebula/tauri-plugin-drag'
import {
  ArrowDownToLine, Copy, ExternalLink, FolderOpen, GripVertical, LayoutGrid, List, Pin, PinOff,
  Plus, RefreshCw, Trash2, X,
} from 'lucide-react'
import { ReadySignal } from '../components/ReadySignal'
import { ColorPicker } from '../components/ColorPicker'
import { ItemThumb } from '../components/ItemThumb'
import { ContextMenu, Dialog, IconButton, Button, Popover, cx, useToast, type MenuEntry } from '../components/ui'
import { api } from '../lib/api'
import { asUrl, formatSize, hostOf, uid } from '../lib/files'
import { useApp } from '../lib/settings'
import type { Shelf, ShelfItem } from '../lib/types'

type View = 'list' | 'grid'

const sameContent = (a: Shelf, b: Shelf) =>
  a.name === b.name && a.color === b.color && a.onTop === b.onTop && JSON.stringify(a.items) === JSON.stringify(b.items)

export default function ShelfWindow({ id }: { id: string }) {
  const { t, settings } = useApp()
  const toast = useToast()
  const win = useMemo(() => getCurrentWindow(), [])

  const [shelf, setShelf] = useState<Shelf | null>(null)
  const shelfRef = useRef<Shelf | null>(null)
  const saveTimer = useRef(0)
  const dirty = useRef(false)

  const [missing, setMissing] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [over, setOver] = useState(false)
  const [view, setView] = useState<View>(() => (localStorage.getItem('shelf-view') === 'grid' ? 'grid' : 'list'))
  const [menu, setMenu] = useState<{ x: number; y: number; item: ShelfItem } | null>(null)
  const [colorOpen, setColorOpen] = useState(false)
  const [textOpen, setTextOpen] = useState(false)
  const [text, setText] = useState('')
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const draggingOut = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  const colorRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const closeColor = useCallback(() => setColorOpen(false), [])
  const closeText = useCallback(() => setTextOpen(false), [])
  const [confirmClear, setConfirmClear] = useState(false)

  /* ---------- load / save ---------- */

  const commit = useCallback((fn: (s: Shelf) => Shelf, immediate = true) => {
    const cur = shelfRef.current
    if (!cur) return
    const next = { ...fn(cur), updatedAt: Date.now() }
    shelfRef.current = next
    setShelf(next)
    window.clearTimeout(saveTimer.current)
    if (immediate) {
      dirty.current = false
      api.saveShelf(next).catch(() => {})
    } else {
      dirty.current = true
      saveTimer.current = window.setTimeout(() => {
        dirty.current = false
        if (shelfRef.current) api.saveShelf(shelfRef.current).catch(() => {})
      }, 350)
    }
  }, [])

  const flush = useCallback(async () => {
    window.clearTimeout(saveTimer.current)
    if (dirty.current && shelfRef.current) {
      dirty.current = false
      await api.saveShelf(shelfRef.current).catch(() => {})
    }
  }, [])

  useEffect(() => {
    api.loadShelf(id).then((s) => {
      shelfRef.current = s
      setShelf(s)
    }).catch(() => api.closeShelf(id))

    // Changes from the library (rename, color) arrive here.
    const un = listen('shelves-changed', () => {
      if (dirty.current) return
      api.loadShelf(id).then((s) => {
        const cur = shelfRef.current
        if (cur && !sameContent(cur, s)) {
          shelfRef.current = s
          setShelf(s)
        }
      }).catch(() => {})
    })
    const close = win.onCloseRequested(async () => { await flush() })
    return () => {
      un.then((f) => f())
      close.then((f) => f())
    }
  }, [id, win, flush])

  /* ---------- missing files ---------- */

  const refreshMissing = useCallback(async () => {
    const items = (shelfRef.current?.items ?? []).filter((i) => i.path)
    if (!items.length) return setMissing(new Set())
    const infos = await api.statPaths(items.map((i) => i.path!)).catch(() => [])
    const gone = new Set<string>()
    items.forEach((it, idx) => { if (infos[idx] && !infos[idx].exists) gone.add(it.id) })
    setMissing((prev) => (prev.size === gone.size && [...gone].every((g) => prev.has(g)) ? prev : gone))
  }, [])

  useEffect(() => {
    if (shelf) refreshMissing()
  }, [shelf?.items.length, refreshMissing]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const un = win.onFocusChanged(({ payload }) => payload && refreshMissing())
    return () => { un.then((f) => f()) }
  }, [win, refreshMissing])

  const reload = async () => {
    const items = (shelfRef.current?.items ?? []).filter((i) => i.path)
    const infos = await api.statPaths(items.map((i) => i.path!)).catch(() => [])
    const gone = items.filter((_, idx) => infos[idx] && !infos[idx].exists).map((i) => i.id)
    if (gone.length) removeItems(gone)
    else refreshMissing()
  }

  /* ---------- adding items ---------- */

  const scrollEnd = () => requestAnimationFrame(() => listRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }))

  const addItems = useCallback((add: ShelfItem[]) => {
    if (!add.length) return
    commit((s) => ({ ...s, items: [...s.items, ...add] }))
    scrollEnd()
  }, [commit])

  const addPaths = useCallback(async (paths: string[]) => {
    if (!paths.length) return
    const infos = await api.statPaths(paths).catch(() => [])
    const have = new Set((shelfRef.current?.items ?? []).map((i) => i.path).filter(Boolean))
    const add: ShelfItem[] = []
    for (const f of infos) {
      if (!f.exists || have.has(f.path)) continue
      have.add(f.path)
      add.push({ id: uid(), kind: f.isDir ? 'folder' : 'file', path: f.path, name: f.name, size: f.size, addedAt: Date.now() })
    }
    addItems(add)
  }, [addItems])

  const addText = useCallback((raw: string) => {
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (!lines.length) return false
    const urls = lines.map(asUrl)
    if (urls.every(Boolean)) {
      addItems((urls as string[]).map((u) => ({
        id: uid(), kind: 'url' as const, value: u, name: u.replace(/^https?:\/\//i, ''), addedAt: Date.now(),
      })))
    } else {
      const body = raw.trim()
      addItems([{ id: uid(), kind: 'text', value: body, name: lines[0].slice(0, 80), size: body.length, addedAt: Date.now() }])
    }
    return true
  }, [addItems])

  const addImage = useCallback(async (file: File) => {
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'png'
    const bytes = new Uint8Array(await file.arrayBuffer())
    const path = await api.saveClipImage(bytes, ext)
    const d = new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    return {
      id: uid(), kind: 'file' as const, path, managed: true, size: bytes.length, addedAt: Date.now(),
      name: `Image ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.${ext}`,
    }
  }, [])

  // Files dropped from Explorer.
  useEffect(() => {
    let off = false
    let un: (() => void) | undefined
    getCurrentWebview().onDragDropEvent((e) => {
      const p = e.payload
      if (draggingOut.current) return setOver(false)
      if (p.type === 'enter' || p.type === 'over') setOver(true)
      else if (p.type === 'leave') setOver(false)
      else if (p.type === 'drop') {
        setOver(false)
        addPaths(p.paths)
      }
    }).then((f) => (off ? f() : (un = f)))
    return () => { off = true; un?.() }
  }, [addPaths])

  // Ctrl+V: images, links and text.
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const el = e.target as HTMLElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      e.preventDefault()
      const dt = e.clipboardData
      if (!dt) return
      const images = Array.from(dt.files).filter((f) => f.type.startsWith('image/'))
      if (images.length) {
        const made = await Promise.all(images.map(addImage)).catch(() => [])
        addItems(made)
        return
      }
      if (!addText(dt.getData('text/plain'))) toast(t('shelf.nothingToPaste'))
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [addImage, addItems, addText, toast, t])

  /* ---------- removing ---------- */

  const removeItems = useCallback((ids: string[]) => {
    const set = new Set(ids)
    const cur = shelfRef.current
    cur?.items.filter((i) => set.has(i.id) && i.managed && i.path).forEach((i) => api.deleteManaged(i.path!))
    commit((s) => ({ ...s, items: s.items.filter((i) => !set.has(i.id)) }))
    setSelected((sel) => new Set([...sel].filter((x) => !set.has(x))))
  }, [commit])

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      if (e.key === 'Delete' && selected.size) removeItems([...selected])
      else if (e.key === 'Escape') {
        if (selected.size) setSelected(new Set())
        else if (!colorOpen && !textOpen && !menu && (shelfRef.current?.items.length ?? 0) === 0) close()
      }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        setSelected(new Set((shelfRef.current?.items ?? []).map((i) => i.id)))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, removeItems, colorOpen, textOpen, menu]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- dragging out ---------- */

  const beginDrag = useCallback(async (items: ShelfItem[]) => {
    draggingOut.current = true
    setOver(false)
    try {
      const paths: string[] = []
      for (const it of items) {
        if (it.kind === 'file' || it.kind === 'folder') {
          if (it.path && !missing.has(it.id)) paths.push(it.path)
        } else {
          paths.push(await api.exportItem(it.kind, it.name, it.value ?? ''))
        }
      }
      if (!paths.length) {
        draggingOut.current = false
        return
      }
      const icon = await api.dragIcon()
      const ids = items.map((i) => i.id)
      await startDrag({ item: paths, icon }, (r) => {
        draggingOut.current = false
        if (r.result === 'Dropped' && settings.removeAfterDrag) removeItems(ids)
      })
    } catch {
      draggingOut.current = false
    }
  }, [missing, settings.removeAfterDrag, removeItems])

  // The native drag swallows pointer events; the first move afterwards means it ended.
  useEffect(() => {
    const reset = () => { draggingOut.current = false }
    window.addEventListener('pointermove', reset)
    return () => window.removeEventListener('pointermove', reset)
  }, [])

  const gesture = (e: RPointerEvent, getItems: () => ShelfItem[], onTap?: () => void) => {
    if (e.button !== 0) return
    const sx = e.clientX
    const sy = e.clientY
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
        cleanup()
        beginDrag(getItems())
      }
    }
    const up = () => {
      cleanup()
      onTap?.()
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  /** Rubber-band selection: drag on an empty spot of the list. */
  const startMarquee = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return
    const box = e.currentTarget
    const r = box.getBoundingClientRect()
    const local = (x: number, y: number) => ({ x: x - r.left + box.scrollLeft, y: y - r.top + box.scrollTop })
    const start = local(e.clientX, e.clientY)
    const keep = e.ctrlKey || e.metaKey
    const base = keep ? new Set(selected) : new Set<string>()
    if (!keep) setSelected(new Set())
    let moved = false
    const move = (ev: PointerEvent) => {
      const p = local(ev.clientX, ev.clientY)
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 4) return
      moved = true
      const rect = { x1: Math.min(start.x, p.x), y1: Math.min(start.y, p.y), x2: Math.max(start.x, p.x), y2: Math.max(start.y, p.y) }
      setMarquee(rect)
      const next = new Set(base)
      box.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
        const b = el.getBoundingClientRect()
        const lx = b.left - r.left + box.scrollLeft
        const ly = b.top - r.top + box.scrollTop
        if (lx < rect.x2 && lx + b.width > rect.x1 && ly < rect.y2 && ly + b.height > rect.y1) next.add(el.dataset.id!)
      })
      setSelected(next)
      // scroll while the band touches the top or bottom edge
      if (ev.clientY > r.bottom - 16) box.scrollTop += 12
      else if (ev.clientY < r.top + 16) box.scrollTop -= 12
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setMarquee(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  /* ---------- item actions ---------- */

  const copyText = (value: string) =>
    navigator.clipboard.writeText(value).then(() => toast(t('shelf.copied'))).catch(() => {})

  const openItem = (it: ShelfItem) => {
    if (it.kind === 'text') return void copyText(it.value ?? '')
    const run = it.kind === 'url' ? api.openUrl(it.value ?? '') : api.openPath(it.path ?? '')
    run.catch(() => toast(t('shelf.cantOpen')))
  }

  const onItemDown = (e: RPointerEvent, it: ShelfItem) => {
    if (e.button === 0) {
      if (e.ctrlKey || e.metaKey) {
        setSelected((s) => {
          const n = new Set(s)
          n.has(it.id) ? n.delete(it.id) : n.add(it.id)
          return n
        })
      } else if (!selected.has(it.id)) {
        setSelected(new Set([it.id]))
      }
    }
    gesture(
      e,
      () => {
        const all = shelfRef.current?.items ?? []
        return selected.has(it.id) && selected.size > 1 ? all.filter((i) => selected.has(i.id)) : [it]
      },
      () => {
        if (!e.ctrlKey && !e.metaKey) setSelected(new Set([it.id]))
      },
    )
  }

  const menuItems = (it: ShelfItem): MenuEntry[] => {
    const file = it.kind === 'file' || it.kind === 'folder'
    return [
      ...(it.kind !== 'text' ? [{ label: t('shelf.open'), icon: <ExternalLink size={16} />, onClick: () => openItem(it) }] : []),
      ...(file ? [{ label: t('shelf.reveal'), icon: <FolderOpen size={16} />, onClick: () => api.revealPath(it.path ?? '').catch(() => {}) }] : []),
      { label: file ? t('shelf.copyPath') : t('shelf.copy'), icon: <Copy size={16} />, onClick: () => copyText(file ? it.path ?? '' : it.value ?? '') },
      'sep',
      { label: t('shelf.remove'), icon: <X size={16} />, danger: true, onClick: () => removeItems(selected.has(it.id) ? [...selected] : [it.id]) },
    ]
  }

  const meta = (it: ShelfItem) => {
    if (missing.has(it.id)) return t('shelf.missing')
    if (it.kind === 'folder') return t('shelf.folder')
    if (it.kind === 'url') return hostOf(it.value ?? '')
    if (it.kind === 'text') return t('shelf.text')
    return it.size != null ? formatSize(it.size) : ''
  }

  /* ---------- header actions ---------- */

  const onTop = shelf?.onTop ?? settings.shelfOnTop
  const togglePin = async () => {
    const next = !onTop
    await win.setAlwaysOnTop(next).catch(() => {})
    commit((s) => ({ ...s, onTop: next }))
  }

  const close = async () => {
    await flush()
    await api.closeShelf(id)
  }

  const setViewMode = (v: View) => {
    setView(v)
    localStorage.setItem('shelf-view', v)
  }

  if (!shelf) return null
  const items = shelf.items
  const count = items.length

  return (
    <div className="shelf" style={shelf.color ? ({ '--shelf': shelf.color } as CSSProperties) : undefined}>
      <ReadySignal />
      {shelf.color && <span className="shelf-strip" />}
      <header className={cx('shelf-head', shelf.color && 'tinted')} data-tauri-drag-region>
        <div className="anchor" ref={colorRef}>
          <button type="button" className="color-dot-btn" aria-label={t('shelf.color')} data-tip={t('shelf.color')} onClick={() => setColorOpen((o) => !o)}>
            <span className={cx('color-dot', !shelf.color && 'none')} style={shelf.color ? { background: shelf.color } : undefined} />
          </button>
          {colorOpen && (
            <Popover anchor={colorRef} onClose={closeColor}>
              <ColorPicker value={shelf.color} onPick={(c) => { setColorOpen(false); commit((s) => ({ ...s, color: c })) }} />
            </Popover>
          )}
        </div>
        <input
          className="shelf-name"
          style={{ width: `${Math.min(24, Math.max(8, (shelf.name || t('shelf.name')).length + 2))}ch` }}
          value={shelf.name}
          placeholder={t('shelf.name')}
          maxLength={60}
          spellCheck={false}
          onChange={(e) => commit((s) => ({ ...s, name: e.target.value }), false)}
          onBlur={flush}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="spacer drag-fill" data-tauri-drag-region />
        <IconButton label={onTop ? t('shelf.unpin') : t('shelf.pin')} active={onTop} onClick={togglePin}>
          {onTop ? <Pin size={16} /> : <PinOff size={16} />}
        </IconButton>
        <IconButton label={t('shelf.close')} className="close-btn" onClick={close}>
          <X size={16} />
        </IconButton>
      </header>

      <div className="shelf-body">
        {count === 0 ? (
          <div className="shelf-empty">
            <ArrowDownToLine size={36} strokeWidth={1.5} />
            <div className="empty-title">{t('shelf.drop')}</div>
            <div className="empty-sub">{t('shelf.dropHint')}</div>
          </div>
        ) : (
          <div ref={listRef} className={cx('items', view)} onPointerDown={startMarquee}>
            {items.map((it) => (
              <div
                key={it.id}
                data-id={it.id}
                className={cx('item', selected.has(it.id) && 'selected', missing.has(it.id) && 'missing')}
                onPointerDown={(e) => onItemDown(e, it)}
                onDoubleClick={() => openItem(it)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (!selected.has(it.id)) setSelected(new Set([it.id]))
                  setMenu({ x: e.clientX, y: e.clientY, item: it })
                }}
                data-tip={it.path ?? it.value ?? it.name}
              >
                <ItemThumb item={it} size={view === 'grid' ? 56 : 34} fit={view === 'grid' ? 'contain' : 'cover'} />
                <div className="item-text">
                  <div className="item-name ellipsis">{it.name}</div>
                  <div className="item-meta ellipsis">{meta(it)}</div>
                </div>
                <button
                  type="button"
                  className="item-remove"
                  aria-label={t('shelf.remove')}
                  data-tip={t('shelf.remove')}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => removeItems([it.id])}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {marquee && (
              <div
                className="marquee"
                style={{ left: marquee.x1, top: marquee.y1, width: marquee.x2 - marquee.x1, height: marquee.y2 - marquee.y1 }}
              />
            )}
          </div>
        )}

        {over && (
          <div className="drop-overlay">
            <ArrowDownToLine size={30} />
            <span>{t('shelf.dropOver')}</span>
          </div>
        )}
      </div>

      <footer className="shelf-foot" data-tauri-drag-region>
        <span className="foot-count ellipsis">
          {count === 0 ? t('shelves.empty0') : count === 1 ? t('count.one') : t('count.many', { n: count })}
        </span>
        <span className="spacer drag-fill" data-tauri-drag-region />
        {missing.size > 0 && (
          <IconButton label={t('shelf.reload')} onClick={reload}>
            <RefreshCw size={16} />
          </IconButton>
        )}
        <div className="anchor" ref={textRef}>
          <IconButton label={t('shelf.add')} active={textOpen} onClick={() => setTextOpen((o) => !o)}>
            <Plus size={16} />
          </IconButton>
          {textOpen && (
            <Popover anchor={textRef} onClose={closeText} align="end" prefer="above" className="text-pop">
              <textarea
                autoFocus
                value={text}
                placeholder={t('shelf.textPlaceholder')}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && addText(text)) {
                    setText('')
                    setTextOpen(false)
                  }
                }}
              />
              <Button
                variant="accent"
                disabled={!text.trim()}
                onClick={() => { if (addText(text)) { setText(''); setTextOpen(false) } }}
              >
                {t('shelf.textAdd')}
              </Button>
            </Popover>
          )}
        </div>
        <IconButton
          label={view === 'list' ? t('shelf.viewGrid') : t('shelf.viewList')}
          onClick={() => setViewMode(view === 'list' ? 'grid' : 'list')}
        >
          {view === 'list' ? <LayoutGrid size={16} /> : <List size={16} />}
        </IconButton>
        {count > 0 && (
          <>
            <IconButton label={t('shelf.clear')} onClick={() => setConfirmClear(true)}>
              <Trash2 size={16} />
            </IconButton>
            <button
              type="button"
              className="btn btn-subtle drag-all"
              data-tip={t('shelf.dragAll')}
              onPointerDown={(e) => gesture(e, () => shelfRef.current?.items ?? [])}
            >
              <GripVertical size={16} />
              <span className="ellipsis">{t('shelf.dragAll')}</span>
            </button>
          </>
        )}
      </footer>

      {confirmClear && (
        <Dialog
          title={t('dialog.clearTitle')}
          body={t('dialog.clearBody')}
          confirmLabel={t('shelf.clear')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            setConfirmClear(false)
            removeItems((shelfRef.current?.items ?? []).map((i) => i.id))
          }}
        />
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.item)} onClose={() => setMenu(null)} />}
    </div>
  )
}
