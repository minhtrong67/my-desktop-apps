import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownToLine, Copy, ExternalLink, FolderOpen, RefreshCw, X } from 'lucide-react'
import { api } from '../lib/api'
import { formatSize, hostOf } from '../lib/files'
import { removeMissing } from '../lib/shelfOps'
import { useApp } from '../lib/settings'
import type { Shelf, ShelfItem } from '../lib/types'
import { ItemThumb } from './ItemThumb'
import { IconButton, cx, useToast } from './ui'

/** Large read-only view of a shelf: every item as a tile. */
export function ShelfViewDialog({
  shelf, onClose, onChanged, dropActive,
}: { shelf: Shelf; onClose: () => void; onChanged: () => void; dropActive: boolean }) {
  const { t } = useApp()
  const toast = useToast()
  const [missing, setMissing] = useState<Set<string>>(new Set())

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])

  useEffect(() => {
    const withPath = shelf.items.filter((i) => i.path)
    if (!withPath.length) return
    api.statPaths(withPath.map((i) => i.path!)).then((infos) => {
      const gone = new Set<string>()
      withPath.forEach((it, idx) => { if (infos[idx] && !infos[idx].exists) gone.add(it.id) })
      setMissing(gone)
    }).catch(() => {})
  }, [shelf.items])

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => toast(t('shelf.copied'))).catch(() => {})

  const open = (it: ShelfItem) => {
    if (it.kind === 'text') return void copy(it.value ?? '')
    const run = it.kind === 'url' ? api.openUrl(it.value ?? '') : api.openPath(it.path ?? '')
    run.catch(() => toast(t('shelf.cantOpen')))
  }

  const meta = (it: ShelfItem) => {
    if (missing.has(it.id)) return t('shelf.missing')
    if (it.kind === 'folder') return t('shelf.folder')
    if (it.kind === 'url') return hostOf(it.value ?? '')
    if (it.kind === 'text') return t('shelf.text')
    return it.size != null ? formatSize(it.size) : ''
  }

  const count = shelf.items.length

  const reload = async () => {
    const removed = await removeMissing(shelf).catch(() => 0)
    if (removed) onChanged()
    else {
      const withPath = shelf.items.filter((i) => i.path)
      const infos = await api.statPaths(withPath.map((i) => i.path!)).catch(() => [])
      const gone = new Set<string>()
      withPath.forEach((it, idx) => { if (infos[idx] && !infos[idx].exists) gone.add(it.id) })
      setMissing(gone)
    }
  }

  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('viewer', dropActive && 'is-drop')} data-shelf-id={shelf.id} role="dialog" aria-modal="true" aria-label={shelf.name || t('shelves.untitled')}>
        <header className="viewer-head">
          <span className={cx('color-dot', !shelf.color && 'none')} style={shelf.color ? { background: shelf.color } : undefined} />
          <div className="viewer-title ellipsis">{shelf.name || t('shelves.untitled')}</div>
          <span className="viewer-count">
            {count === 0 ? t('shelves.empty0') : count === 1 ? t('count.one') : t('count.many', { n: count })}
          </span>
          <IconButton label={t('shelf.reload')} onClick={reload}>
            <RefreshCw size={16} />
          </IconButton>
          <IconButton label={t('shelf.close')} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </header>
        <div className="viewer-body">
          {count === 0 ? (
            <div className="empty small"><div className="empty-title">{t('shelves.empty0')}</div></div>
          ) : (
            <div className="viewer-grid">
              {shelf.items.map((it) => (
                <div
                  key={it.id}
                  className={cx('tile', missing.has(it.id) && 'missing')}
                  data-tip={it.path ?? it.value ?? it.name}
                  onDoubleClick={() => open(it)}
                >
                  <div className="tile-actions">
                    {it.kind !== 'text' && (
                      <IconButton label={t('shelf.open')} onClick={() => open(it)}><ExternalLink size={14} /></IconButton>
                    )}
                    {(it.kind === 'file' || it.kind === 'folder') && (
                      <IconButton label={t('shelf.reveal')} onClick={() => api.revealPath(it.path ?? '').catch(() => {})}><FolderOpen size={14} /></IconButton>
                    )}
                    <IconButton
                      label={it.path ? t('shelf.copyPath') : t('shelf.copy')}
                      onClick={() => copy(it.path ?? it.value ?? '')}
                    >
                      <Copy size={14} />
                    </IconButton>
                  </div>
                  <ItemThumb item={it} size={76} fit="contain" />
                  <div className="tile-name">{it.name}</div>
                  <div className="item-meta ellipsis">{meta(it)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        {dropActive && (
          <div className="drop-overlay">
            <ArrowDownToLine size={30} />
            <span>{t('shelf.dropOver')}</span>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
