import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { getCurrentWindow } from '@tauri-apps/api/window'
import './styles.css'
import { SettingsProvider } from './lib/settings'
import { ToastProvider } from './components/ui'
import { TooltipHost } from './components/Tooltip'

// A native-feeling app has no browser menu (except in text fields).
document.addEventListener('contextmenu', (e) => {
  const el = e.target as HTMLElement
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) e.preventDefault()
})

const label = getCurrentWindow().label
const isShelf = label.startsWith('shelf-')

// Each window only loads the code it needs.
const MainApp = lazy(() => import('./views/MainApp'))
const ShelfWindow = lazy(() => import('./views/ShelfWindow'))

createRoot(document.getElementById('root')!).render(
  <SettingsProvider>
    <ToastProvider>
      <TooltipHost />
      <Suspense fallback={null}>
        {isShelf ? <ShelfWindow id={label.slice('shelf-'.length)} /> : <MainApp />}
      </Suspense>
    </ToastProvider>
  </SettingsProvider>,
)
