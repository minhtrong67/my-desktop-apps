import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

export function cx(...a: (string | false | null | undefined)[]): string {
  return a.filter(Boolean).join(' ')
}

/* ---------- Buttons ---------- */

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'accent' | 'subtle'
  icon?: ReactNode
}

export function Button({ variant = 'default', icon, children, className, ...rest }: BtnProps) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, className)} {...rest}>
      {icon}
      {children && <span className="ellipsis">{children}</span>}
    </button>
  )
}

export function IconButton({
  label, children, className, active, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      className={cx('icon-btn', active && 'is-active', className)}
      aria-label={label}
      data-tip={label}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ---------- Switch / Segmented ---------- */

export function Switch({
  checked, onChange, label,
}: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cx('switch', checked && 'on')}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  )
}

export function Segmented<T extends string>({
  value, options, onChange,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={cx('seg', o.value === value && 'on')}
          onClick={() => onChange(o.value)}
        >
          <span className="ellipsis">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Outside click ---------- */

export function useOutside<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open, onClose])
  return ref
}

/* ---------- Context menu ---------- */

export type MenuEntry =
  | 'sep'
  | { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }

export function ContextMenu({
  x, y, items, onClose,
}: { x: number; y: number; items: MenuEntry[]; onClose: () => void }) {
  const ref = useOutside<HTMLDivElement>(true, onClose)
  const [pos, setPos] = useState({ x, y })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      x: Math.max(4, Math.min(x, window.innerWidth - r.width - 4)),
      y: Math.max(4, Math.min(y, window.innerHeight - r.height - 4)),
    })
  }, [x, y, ref])

  return createPortal(
    <div ref={ref} className="flyout menu" style={{ left: pos.x, top: pos.y }} role="menu">
      {items.map((it, i) =>
        it === 'sep' ? (
          <div key={i} className="menu-sep" />
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            disabled={it.disabled}
            className={cx('menu-item', it.danger && 'danger')}
            onClick={() => {
              onClose()
              it.onClick()
            }}
          >
            <span className="menu-icon">{it.icon}</span>
            <span className="ellipsis">{it.label}</span>
          </button>
        ),
      )}
    </div>,
    document.body,
  )
}

/* ---------- Toast ---------- */

const ToastContext = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null)
  const timer = useRef<number>(0)
  const show = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setMsg({ text, id: Date.now() })
    timer.current = window.setTimeout(() => setMsg(null), 2000)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      {msg && (
        <div key={msg.id} className="toast" role="status">
          {msg.text}
        </div>
      )}
    </ToastContext.Provider>
  )
}

/* ---------- Popover (fixed, never clipped) ---------- */

export function Popover({
  anchor, onClose, children, align = 'start', prefer = 'below', className,
}: {
  anchor: React.RefObject<HTMLElement | null>
  onClose: () => void
  children: ReactNode
  align?: 'start' | 'end'
  prefer?: 'below' | 'above'
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    const a = anchor.current?.getBoundingClientRect()
    const el = ref.current
    if (!a || !el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const x = Math.max(6, Math.min(align === 'end' ? a.right - r.width : a.left, vw - r.width - 6))
    const below = a.bottom + 6
    const above = a.top - r.height - 6
    let y = prefer === 'below' ? below : above
    if (prefer === 'below' && below + r.height > vh - 6 && above >= 6) y = above
    if (prefer === 'above' && above < 6 && below + r.height <= vh - 6) y = below
    setPos({ x, y: Math.max(6, Math.min(y, vh - r.height - 6)) })
  }, [anchor, align, prefer])

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const n = e.target as Node
      if (ref.current?.contains(n) || anchor.current?.contains(n)) return
      onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [anchor, onClose])

  return createPortal(
    <div
      ref={ref}
      className={cx('flyout popover-fixed', className)}
      style={{ left: pos?.x ?? 0, top: pos?.y ?? 0, visibility: pos ? 'visible' : 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  )
}

/* ---------- Dialog (confirm) ---------- */

export function Dialog({
  title, body, confirmLabel, cancelLabel, onConfirm, onCancel,
}: {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onCancel])

  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h3 className="dialog-title">{title}</h3>
        <p className="dialog-body">{body}</p>
        <div className="dialog-actions">
          <Button variant="accent" autoFocus onClick={onConfirm}>{confirmLabel}</Button>
          <Button onClick={onCancel}>{cancelLabel}</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
