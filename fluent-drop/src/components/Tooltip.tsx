import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface Tip {
  text: string
  left: number
  right: number
  top: number
  bottom: number
}

function TipView({ tip }: { tip: Tip }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    const x = Math.max(6, Math.min((tip.left + tip.right) / 2 - w / 2, vw - w - 6))
    let y = tip.bottom + 8
    if (y + h > vh - 6) y = tip.top - h - 8
    setPos({ x, y: Math.max(6, y) })
  }, [tip])

  return createPortal(
    <div ref={ref} className="tooltip" style={{ left: pos?.x ?? 0, top: pos?.y ?? 0, visibility: pos ? 'visible' : 'hidden' }}>
      {tip.text}
    </div>,
    document.body,
  )
}

/** One tooltip for the whole window: any element with data-tip gets it after a short delay. */
export function TooltipHost() {
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    let timer = 0
    let current: HTMLElement | null = null

    const hide = () => {
      window.clearTimeout(timer)
      current = null
      setTip(null)
    }
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tip]') ?? null
      if (el === current) return
      hide()
      if (!el) return
      current = el
      timer = window.setTimeout(() => {
        if (!el.isConnected) return
        const r = el.getBoundingClientRect()
        const text = el.dataset.tip
        if (text) setTip({ text, left: r.left, right: r.right, top: r.top, bottom: r.bottom })
      }, 450)
    }

    document.addEventListener('pointerover', over)
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('keydown', hide, true)
    document.addEventListener('scroll', hide, true)
    document.documentElement.addEventListener('mouseleave', hide)
    window.addEventListener('blur', hide)
    return () => {
      hide()
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('keydown', hide, true)
      document.removeEventListener('scroll', hide, true)
      document.documentElement.removeEventListener('mouseleave', hide)
      window.removeEventListener('blur', hide)
    }
  }, [])

  return tip ? <TipView key={`${tip.text}${tip.left}${tip.top}`} tip={tip} /> : null
}
