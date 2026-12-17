import type { Effect } from '../lib/types'

const images = import.meta.glob('../assets/effects/*.{png,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const norm = (s: string) => s.toLowerCase().replace(/[-_ ]/g, '')

function imageFor(effect: Effect): string | undefined {
  const key = Object.keys(images).find((p) => {
    const file = p.split('/').pop() ?? ''
    return norm(file.replace(/\.[^.]+$/, '')) === norm(effect)
  })
  return key ? images[key] : undefined
}

/** Drop mica.png / micaalt.png / acrylic.png / smoke.png into src/assets/effects to use real screenshots. */
export function EffectPreview({ effect }: { effect: Effect }) {
  const img = imageFor(effect)
  if (img) {
    return (
      <div className="fx-preview">
        <img src={img} alt="" draggable={false} />
      </div>
    )
  }
  return (
    <div className={`fx-preview fx-${effect}`}>
      <div className="fx-wall">
        <i />
        <i />
        <i />
      </div>
      <div className="fx-win">
        <div className="fx-bar" />
        <div className="fx-line l1" />
        <div className="fx-line l2" />
        <div className="fx-chip" />
      </div>
    </div>
  )
}
