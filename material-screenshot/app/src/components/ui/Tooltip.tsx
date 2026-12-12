import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'

type Side = 'top' | 'bottom' | 'left' | 'right'
interface Props { label?: ReactNode; shortcut?: string; side?: Side; children: ReactNode; className?: string }

const GAP = 8      // distance from the target
const EDGE = 8     // minimum distance from the window edge
const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

/** Themed tooltip. It flips to the opposite side when there is no room and is clamped inside the window, so it never gets cut off at a corner. */
export function Tooltip({ label, shortcut, side = 'bottom', children, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [target, setTarget] = useState<DOMRect | null>(null)
  const [place, setPlace] = useState<{ x: number; y: number; side: Side } | null>(null)

  const hide = useCallback(() => { clearTimeout(timer.current); setTarget(null); setPlace(null) }, [])
  const show = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const el = ref.current?.firstElementChild ?? ref.current
      if (el) setTarget(el.getBoundingClientRect())
    }, 380)
  }, [])

  // measure the real tooltip size, then pick the side and position
  useLayoutEffect(() => {
    if (!target || !tip.current) return
    const { width: w, height: h } = tip.current.getBoundingClientRect()
    const vw = window.innerWidth, vh = window.innerHeight
    const room: Record<Side, number> = { top: target.top - EDGE, bottom: vh - target.bottom - EDGE, left: target.left - EDGE, right: vw - target.right - EDGE }
    const need = (s: Side) => (s === 'top' || s === 'bottom' ? h : w) + GAP
    const s = room[side] >= need(side) || room[OPPOSITE[side]] < need(side) ? side : OPPOSITE[side]
    const cx = target.left + target.width / 2, cy = target.top + target.height / 2
    let x = s === 'left' ? target.left - GAP - w : s === 'right' ? target.right + GAP : cx - w / 2
    let y = s === 'top' ? target.top - GAP - h : s === 'bottom' ? target.bottom + GAP : cy - h / 2
    x = Math.min(Math.max(x, EDGE), Math.max(EDGE, vw - w - EDGE))
    y = Math.min(Math.max(y, EDGE), Math.max(EDGE, vh - h - EDGE))
    setPlace({ x, y, side: s })
  }, [target, side])

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!target) return
    window.addEventListener('scroll', hide, true)
    window.addEventListener('blur', hide)
    window.addEventListener('resize', hide)
    return () => { window.removeEventListener('scroll', hide, true); window.removeEventListener('blur', hide); window.removeEventListener('resize', hide) }
  }, [target, hide])

  if (!label) return <>{children}</>
  const origin = !place ? 'center' : place.side === 'top' ? 'bottom center' : place.side === 'bottom' ? 'top center' : place.side === 'left' ? 'center right' : 'center left'
  return (
    <span ref={ref} className={className ?? 'inline-flex'} onMouseEnter={show} onMouseLeave={hide} onMouseDown={hide} onFocus={show} onBlur={hide}>
      {children}
      {target && createPortal(
        <div ref={tip} role="tooltip" className="glass glass-inverse pointer-events-none fixed left-0 top-0 z-[200] w-max max-w-[18rem] rounded-lg text-inverse-on-surface"
          style={{ transform: `translate(${place?.x ?? 0}px, ${place?.y ?? 0}px)`, visibility: place ? 'visible' : 'hidden' }}>
          <div className={cn('flex items-center gap-2 px-2.5 py-1.5 text-[0.75rem] font-medium leading-snug', place && 'anim-pop')} style={{ transformOrigin: origin }}>
            <span>{label}</span>
            {shortcut && <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[0.68rem] font-semibold leading-none">{shortcut}</span>}
          </div>
        </div>, document.body)}
    </span>
  )
}
