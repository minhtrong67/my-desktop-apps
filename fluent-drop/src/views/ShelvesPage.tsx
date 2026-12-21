import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { Eye, EyeOff, Layers, Maximize2, Palette, Plus, Search, Trash2 } from 'lucide-react'
import { ColorPicker } from '../components/ColorPicker'
import { ItemThumb } from '../components/ItemThumb'
import { ShelfViewDialog } from '../components/ShelfViewDialog'
import { Button, Dialog, IconButton, Popover, cx, useToast } from '../components/ui'
import { api } from '../lib/api'
import { addPathsToShelf } from '../lib/shelfOps'
import { useApp } from '../lib/settings'
import type { Lang } from '../lib/i18n'
import type { Shelf } from '../lib/types'

function ago(ts: number, lang: Lang): string {
  const diff = ts - Date.now()
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const min = Math.round(diff / 60000)
  if (Math.abs(min) < 1) return rtf.format(0, 'minute')
  if (Math.abs(min) < 60) return rtf.format(min, 'minute')
  const h = Math.round(min / 60)
  if (Math.abs(h) < 24) return rtf.format(h, 'hour')
  const d = Math.round(h / 24)
  if (Math.abs(d) < 30) return rtf.format(d, 'day')
  return new Date(ts).toLocaleDateString(lang)
}

function ShelfCard({
  shelf, onChanged, onView, dropActive,
}: { shelf: Shelf; onChanged: () => void; onView: () => void; dropActive: boolean }) {
  const { t, lang } = useApp()
  const toast = useToast()
  const [name, setName] = useState(shelf.name)
  const [focused, setFocused] = useState(false)
  const [colorOpen, setColorOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const colorRef = useRef<HTMLDivElement>(null)
  const closeColor = useCallback(() => setColorOpen(false), [])

  // Follow renames made elsewhere, but never overwrite what is being typed.
  useEffect(() => {
    if (!focused) setName(shelf.name)
  }, [shelf.name, focused])

  const save = (patch: Partial<Shelf>) =>
    api.saveShelf({ ...shelf, ...patch, updatedAt: Date.now() }).then(onChanged).catch(() => {})

  const commitName = () => {
    setFocused(false)
    const n = name.trim()
    setName(n)
    if (n !== shelf.name) save({ name: n })
  }

  const toggleVisible = () => {
    const run = shelf.open ? api.closeShelf(shelf.id) : api.openShelf(shelf.id)
    run.then(() => window.setTimeout(onChanged, 150)).catch(() => {})
  }

  const count = shelf.items.length
  const preview = shelf.items.slice(0, 6)

  return (
    <div
      className={cx('shelf-card', shelf.open && 'is-open', dropActive && 'is-drop')}
      data-shelf-id={shelf.id}
      style={shelf.color ? ({ '--shelf': shelf.color } as React.CSSProperties) : undefined}
      onDoubleClick={() => !shelf.open && api.openShelf(shelf.id)}
    >
      {shelf.color && <span className="card-strip" />}
      <div className="card-head">
        <input
          className="card-name-input"
          value={name}
          placeholder={t('shelves.untitled')}
          maxLength={60}
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            if (e.key === 'Escape') {
              setName(shelf.name)
              ;(e.target as HTMLInputElement).blur()
            }
          }}
        />
        {shelf.open && <span className="badge">{t('shelves.openNow')}</span>}
      </div>
      <div className="card-meta ellipsis">
        {count === 0 ? t('shelves.empty0') : count === 1 ? t('count.one') : t('count.many', { n: count })}
        {' · '}
        {ago(shelf.updatedAt, lang)}
      </div>
      <div className="card-preview">
        {preview.map((it) => (
          <ItemThumb key={it.id} item={it} size={30} />
        ))}
        {count > preview.length && <span className="more">+{count - preview.length}</span>}
      </div>
      <div className="card-actions">
        <IconButton label={t('shelves.view')} onClick={onView}>
          <Maximize2 size={16} />
        </IconButton>
        <IconButton
          label={shelf.open ? t('shelves.hide') : t('shelves.show')}
          active={shelf.open}
          onClick={toggleVisible}
        >
          {shelf.open ? <Eye size={16} /> : <EyeOff size={16} />}
        </IconButton>
        <div className="anchor" ref={colorRef}>
          <IconButton label={t('shelves.color')} onClick={() => setColorOpen((o) => !o)} active={colorOpen}>
            <Palette size={16} />
          </IconButton>
          {colorOpen && (
            <Popover anchor={colorRef} onClose={closeColor} align="end">
              <ColorPicker value={shelf.color} onPick={(c) => { setColorOpen(false); save({ color: c }) }} />
            </Popover>
          )}
        </div>
        <span className="spacer" />
        <IconButton label={t('shelves.delete')} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} />
        </IconButton>
      </div>
      {confirmDelete && (
        <Dialog
          title={t('dialog.deleteTitle')}
          body={t('dialog.deleteBody')}
          confirmLabel={t('shelves.delete')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false)
            api.deleteShelf(shelf.id).then(() => { toast(t('shelves.deleted')); onChanged() })
          }}
        />
      )}
    </div>
  )
}

export function ShelvesPage() {
  const { t } = useApp()
  const [shelves, setShelves] = useState<Shelf[] | null>(null)
  const [q, setQ] = useState('')
  const timer = useRef<number>(0)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [dropId, setDropId] = useState<string | null>(null)
  const viewingRef = useRef<string | null>(null)
  const shelvesRef = useRef<Shelf[] | null>(null)
  viewingRef.current = viewingId
  shelvesRef.current = shelves

  const load = useCallback(() => {
    api.listShelves().then(setShelves).catch(() => setShelves([]))
  }, [])

  useEffect(() => {
    load()
    const soon = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(load, 120)
    }
    const un = listen('shelves-changed', soon)
    window.addEventListener('focus', soon)
    return () => {
      un.then((f) => f())
      window.removeEventListener('focus', soon)
      window.clearTimeout(timer.current)
    }
  }, [load])

  // Files dropped on a card (or on the open large view) go into that shelf.
  useEffect(() => {
    let off = false
    let un: (() => void) | undefined
    const targetAt = (x: number, y: number): string | null => {
      if (viewingRef.current) return viewingRef.current
      const dpr = window.devicePixelRatio || 1
      const el = document.elementFromPoint(x / dpr, y / dpr) as HTMLElement | null
      return el?.closest<HTMLElement>('[data-shelf-id]')?.dataset.shelfId ?? null
    }
    getCurrentWebview().onDragDropEvent(async (e) => {
      const p = e.payload
      if (p.type === 'leave') return setDropId(null)
      const id = targetAt(p.position.x, p.position.y)
      if (p.type !== 'drop') return setDropId(id)
      setDropId(null)
      const shelf = id ? shelvesRef.current?.find((s) => s.id === id) : undefined
      if (shelf && (await addPathsToShelf(shelf, p.paths).catch(() => false))) load()
    }).then((f) => (off ? f() : (un = f)))
    return () => { off = true; un?.() }
  }, [load])

  const viewing = shelves?.find((s) => s.id === viewingId) ?? null

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!shelves) return []
    if (!needle) return shelves
    return shelves.filter(
      (s) => s.name.toLowerCase().includes(needle) || s.items.some((i) => i.name.toLowerCase().includes(needle)),
    )
  }, [shelves, q])

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head-text">
          <h1 className="page-title">{t('shelves.title')}</h1>
          <p className="page-sub ellipsis">{t('shelves.hint')}</p>
        </div>
        <Button variant="accent" icon={<Plus size={16} />} onClick={() => api.openShelf()}>
          {t('shelves.new')}
        </Button>
      </div>

      {shelves && shelves.length > 0 && (
        <label className="search">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('shelves.search')} />
        </label>
      )}

      {shelves && shelves.length === 0 && (
        <div className="empty">
          <Layers size={40} strokeWidth={1.5} />
          <div className="empty-title">{t('shelves.empty')}</div>
          <div className="empty-sub">{t('shelves.emptyHint')}</div>
        </div>
      )}

      {shelves && shelves.length > 0 && list.length === 0 && (
        <div className="empty small">
          <Search size={32} strokeWidth={1.5} />
          <div className="empty-title">{t('shelves.noMatch')}</div>
        </div>
      )}

      <div className="shelf-grid">
        {list.map((s) => (
          <ShelfCard key={s.id} shelf={s} onChanged={load} onView={() => setViewingId(s.id)} dropActive={dropId === s.id && !viewingId} />
        ))}
      </div>
      {viewing && (
        <ShelfViewDialog
          shelf={viewing}
          onClose={() => setViewingId(null)}
          onChanged={load}
          dropActive={dropId === viewing.id}
        />
      )}
    </div>
  )
}
