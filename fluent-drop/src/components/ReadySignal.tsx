import { useEffect } from 'react'
import { api } from '../lib/api'

/** Shows the window after the first real paint of its content (no empty flash). */
export function ReadySignal() {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => api.ready().catch(() => {})))
    return () => cancelAnimationFrame(id)
  }, [])
  return null
}
