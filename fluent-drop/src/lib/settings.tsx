import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { api } from './api'
import { onAccent } from './colors'
import { dictionaries, resolveLanguage, translate, type Key, type Lang } from './i18n'
import { DEFAULT_SETTINGS, type Settings } from './types'

const FONT_PX = { small: 13, medium: 14, large: 16 } as const

interface Ctx {
  settings: Settings
  lang: Lang
  win11: boolean
  dark: boolean
  accent: string
  t: (key: Key, vars?: Record<string, string | number>) => string
  update: (patch: Partial<Settings>) => void
  reset: () => void
}

const SettingsContext = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const c = useContext(SettingsContext)
  if (!c) throw new Error('SettingsProvider missing')
  return c
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const [systemAccent, setSystemAccent] = useState('#0078D7')
  const [win11, setWin11] = useState(true)
  const shown = useRef(false)

  // Load once, then follow changes made in any window.
  useEffect(() => {
    api.getSettings().then(setSettings).catch(() => setSettings(DEFAULT_SETTINGS))
    api.platform().then((p) => setWin11(p.win11)).catch(() => {})
    api.accent().then((a) => a && setSystemAccent(a)).catch(() => {})
    const un = [
      listen<Settings>('settings-changed', (e) => setSettings(e.payload)),
      listen<string>('accent-changed', (e) => setSystemAccent(e.payload)),
    ]
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onMq = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onMq)
    return () => {
      un.forEach((p) => p.then((f) => f()))
      mq.removeEventListener('change', onMq)
    }
  }, [])

  const s = settings ?? DEFAULT_SETTINGS
  const lang = resolveLanguage(s.language)
  const dark = s.theme === 'system' ? systemDark : s.theme === 'dark'
  const accent = s.accentAuto ? systemAccent : s.accent

  // Push everything to the document.
  useEffect(() => {
    if (!settings) return
    const root = document.documentElement
    root.dataset.theme = dark ? 'dark' : 'light'
    root.dataset.effect = win11 ? 'mica' : 'solid'
    root.style.setProperty('--accent', accent)
    root.style.setProperty('--on-accent', onAccent(accent))
    root.style.fontSize = `${FONT_PX[s.textSize]}px`
    root.lang = lang
    document.title = dictionaries[lang]['app.name']
    // Show the window only after the first styled paint (no white flash).
    if (!shown.current) {
      shown.current = true
      requestAnimationFrame(() => requestAnimationFrame(() => api.ready().catch(() => {})))
    }
  }, [settings, dark, accent, win11, s.textSize, lang])

  useEffect(() => {
    if (settings && getCurrentWindow().label === 'main') api.trayLanguage(lang).catch(() => {})
  }, [settings, lang])

  const latest = useRef<Settings>(DEFAULT_SETTINGS)
  if (settings) latest.current = settings

  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...latest.current, ...patch }
    latest.current = next
    setSettings(next)
    api.setSettings(next).catch(() => {})
  }, [])

  const reset = useCallback(() => {
    latest.current = DEFAULT_SETTINGS
    setSettings(DEFAULT_SETTINGS)
    api.setSettings(DEFAULT_SETTINGS).catch(() => {})
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      settings: s, lang, win11, dark, accent,
      t: (key, vars) => translate(lang, key, vars),
      update, reset,
    }),
    [s, lang, win11, dark, accent, update, reset],
  )

  if (!settings) return null
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
