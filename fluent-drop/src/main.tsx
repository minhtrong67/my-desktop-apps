import { createRoot } from 'react-dom/client'
import { getCurrentWindow } from '@tauri-apps/api/window'
import './styles.css'
import { SettingsProvider } from './lib/settings'
import { ToastProvider } from './components/ui'
import MainApp from './views/MainApp'
import ShelfWindow from './views/ShelfWindow'

// A native-feeling app has no browser menu (except in text fields).
document.addEventListener('contextmenu', (e) => {
  const el = e.target as HTMLElement
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) e.preventDefault()
})

const label = getCurrentWindow().label

createRoot(document.getElementById('root')!).render(
  <SettingsProvider>
    <ToastProvider>
      {label.startsWith('shelf-') ? <ShelfWindow id={label.slice('shelf-'.length)} /> : <MainApp />}
    </ToastProvider>
  </SettingsProvider>,
)
