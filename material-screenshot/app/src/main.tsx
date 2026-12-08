import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/fonts'
import './index.css'
import { settingsStore } from './lib/settings'
import { accentStore } from './lib/accent'
import { applyTheme, effectiveSeed } from './lib/theme'
import { App } from './App'

// Apply the colour scheme before the first render so the window never flashes the wrong colours.
const s = settingsStore.get()
applyTheme({ ...s, seed: effectiveSeed(s, accentStore.get().hex) }, window.matchMedia('(prefers-color-scheme: dark)').matches)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
