/** The Claude spark: a burst of rounded rays in Claude's brand orange. */
const RAYS = [1, 0.8, 0.96, 0.7, 1, 0.84, 0.92, 0.72, 1, 0.8, 0.94, 0.76]

export function ClaudeMark({ size = 24, color = '#D97757', className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className={className}>
      <g stroke={color} strokeWidth="5.2" strokeLinecap="round">
        {RAYS.map((len, i) => {
          const a = ((i * 30 + (i % 2 ? 4 : -3)) * Math.PI) / 180, r = 20 * len
          return <line key={i} x1="24" y1="24" x2={(24 + r * Math.sin(a)).toFixed(2)} y2={(24 - r * Math.cos(a)).toFixed(2)} />
        })}
      </g>
      <circle cx="24" cy="24" r="6" fill={color} />
    </svg>
  )
}
