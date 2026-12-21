import { useEffect, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useApp } from '../lib/settings'

export function WindowControls({ canMaximize = true }: { canMaximize?: boolean }) {
  const { t } = useApp()
  const win = getCurrentWindow()
  const [maxed, setMaxed] = useState(false)

  useEffect(() => {
    if (!canMaximize) return
    let alive = true
    const sync = () => win.isMaximized().then((m) => alive && setMaxed(m)).catch(() => {})
    sync()
    const un = win.onResized(sync)
    return () => {
      alive = false
      un.then((f) => f())
    }
  }, [win, canMaximize])

  return (
    <div className="win-controls">
      <button className="win-btn" aria-label={t('win.minimize')} data-tip={t('win.minimize')} onClick={() => win.minimize()}>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" /></svg>
      </button>
      {canMaximize && (
        <button
          className="win-btn"
          aria-label={maxed ? t('win.restore') : t('win.maximize')}
          data-tip={maxed ? t('win.restore') : t('win.maximize')}
          onClick={() => win.toggleMaximize()}
        >
          {maxed ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor">
              <path d="M2.5 2.5V.5h7v7h-2" />
              <rect x="0.5" y="2.5" width="7" height="7" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor">
              <rect x="0.5" y="0.5" width="9" height="9" />
            </svg>
          )}
        </button>
      )}
      <button className="win-btn close" aria-label={t('win.close')} data-tip={t('win.close')} onClick={() => win.close()}>
        <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor"><path d="M0 0l10 10M10 0L0 10" /></svg>
      </button>
    </div>
  )
}
