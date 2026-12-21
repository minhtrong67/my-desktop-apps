import { useState } from 'react'
import { House, Settings as SettingsIcon } from 'lucide-react'
import { ReadySignal } from '../components/ReadySignal'
import { WindowControls } from '../components/WindowControls'
import { IconButton } from '../components/ui'
import { useApp } from '../lib/settings'
import { SettingsPage } from './SettingsPage'
import { ShelvesPage } from './ShelvesPage'

export default function MainApp() {
  const { t } = useApp()
  const [page, setPage] = useState<'shelves' | 'settings'>('shelves')

  return (
    <div className="app">
      <ReadySignal />
      <header className="titlebar" data-tauri-drag-region>
        <img className="titlebar-icon" src="/icon.png" alt="" width={16} height={16} draggable={false} />
        <span className="titlebar-title">{t('app.name')}</span>
        <IconButton label={t('nav.home')} active={page === 'shelves'} onClick={() => setPage('shelves')}>
          <House size={16} />
        </IconButton>
        <IconButton label={t('nav.settings')} active={page === 'settings'} onClick={() => setPage('settings')}>
          <SettingsIcon size={16} />
        </IconButton>
        <WindowControls />
      </header>
      <main className="content">
        <div key={page} className="page-fade">
          {page === 'shelves' ? <ShelvesPage /> : <SettingsPage />}
        </div>
      </main>
    </div>
  )
}
