import { useEffect, useState, useSyncExternalStore } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

type Kind = 'info' | 'success' | 'warning' | 'error'
export interface ToastAction { label: string; onClick: () => void }
interface Opts { dur?: number; action?: ToastAction }
interface Item { id: number; kind: Kind; msg: string; dur: number; action?: ToastAction; leaving?: boolean }

const MAX = 2
const EXIT_MS = 180

/** Reading time grows with the message length, capped so a toast never lingers. */
const autoDur = (kind: Kind, msg: string) => {
  const base = 1500 + msg.length * 38
  if (kind === 'error') return Math.min(6000, Math.max(4000, base + 1200))
  if (kind === 'warning') return Math.min(5000, Math.max(3000, base + 600))
  return Math.min(3600, Math.max(2000, base))
}

let items: Item[] = []
let seq = 0
const subs = new Set<() => void>()
const emit = () => { items = [...items]; subs.forEach((f) => f()) }

function dismiss(id: number) {
  const it = items.find((i) => i.id === id)
  if (!it || it.leaving) return
  it.leaving = true; emit()
  setTimeout(() => { items = items.filter((i) => i.id !== id); emit() }, EXIT_MS)
}

const push = (kind: Kind) => (msg: string, o: Opts = {}) => {
  const id = ++seq
  items = [...items.filter((i) => !(i.msg === msg && i.kind === kind)), { id, kind, msg, dur: o.dur ?? autoDur(kind, msg), action: o.action }]
  while (items.filter((i) => !i.leaving).length > MAX) dismiss(items.find((i) => !i.leaving)!.id)
  emit()
}
export const toast = { info: push('info'), success: push('success'), warning: push('warning'), error: push('error') }

const STYLE: Record<Kind, { icon: LucideIcon; box: string }> = {
  info: { icon: Info, box: 'bg-inverse-surface text-inverse-on-surface' },
  success: { icon: CheckCircle2, box: 'bg-success-container text-on-success-container' },
  warning: { icon: AlertTriangle, box: 'bg-warning-container text-on-warning-container' },
  error: { icon: XCircle, box: 'bg-error-container text-on-error-container' },
}

function ToastItem({ it, closeLabel }: { it: Item; closeLabel: string }) {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || it.leaving) return
    const t = setTimeout(() => dismiss(it.id), it.dur)
    return () => clearTimeout(t)
  }, [it.id, it.dur, it.leaving, paused])
  const s = STYLE[it.kind], Icon = s.icon, closable = it.kind === 'error' || it.kind === 'warning'
  return (
    <div role={it.kind === 'error' ? 'alert' : 'status'} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      className={cn('pointer-events-auto flex max-w-[min(92vw,26rem)] items-center gap-3 rounded-2xl py-2.5 pl-4 pr-2 elev-3', s.box)}
      style={{ animation: `${it.leaving ? 'toast-out' : 'toast-in'} ${it.leaving ? EXIT_MS : 380}ms ${it.leaving ? 'ease-in' : 'var(--ease-spring)'} both` }}>
      <Icon size={20} className="shrink-0" />
      <p className="min-w-0 flex-1 break-words py-0.5 text-[0.85rem] font-medium leading-snug">{it.msg}</p>
      {it.action && (
        <button type="button" onClick={() => { it.action!.onClick(); dismiss(it.id) }} className="sl morph h-8 shrink-0 px-3 text-[0.8rem] font-semibold">{it.action.label}</button>
      )}
      {closable && <button type="button" aria-label={closeLabel} onClick={() => dismiss(it.id)} className="sl morph flex h-8 w-8 shrink-0 items-center justify-center"><X size={16} /></button>}
      {!closable && !it.action && <span className="w-2 shrink-0" />}
    </div>
  )
}

export function ToastHost({ closeLabel }: { closeLabel: string }) {
  const list = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => items)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-12 z-[400] flex flex-col items-center gap-2 px-3">
      {list.map((i) => <ToastItem key={i.id} it={i} closeLabel={closeLabel} />)}
    </div>
  )
}
