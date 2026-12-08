import { cookiePath } from '../../lib/shapes'
import { cn } from '../../lib/cn'

const D = cookiePath(24, 24, 18, 3.2, 8)

/** Material 3 Expressive loading indicator: a scalloped shape that rotates (transform only, so it stays smooth). */
export function Loader({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="progressbar" aria-busy="true" className={cn('text-primary', className)} style={{ animation: 'spin-slow 1.6s cubic-bezier(.5,.1,.3,.9) infinite' }}>
      <path d={D} fill="currentColor" />
    </svg>
  )
}

/** Decorative scalloped shape. */
export function Cookie({ className, lobes = 9, amp = 0.07, style }: { className?: string; lobes?: number; amp?: number; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className} style={style}>
      <path d={cookiePath(50, 50, 46 - amp * 46, amp * 46, lobes)} fill="currentColor" />
    </svg>
  )
}
