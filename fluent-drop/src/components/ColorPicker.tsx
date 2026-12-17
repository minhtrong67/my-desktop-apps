import { Check } from 'lucide-react'
import { SHELF_COLORS, onAccent } from '../lib/colors'
import { useApp } from '../lib/settings'

export function ColorPicker({ value, onPick }: { value: string | null; onPick: (c: string | null) => void }) {
  const { t } = useApp()
  return (
    <div className="color-picker">
      <div className="color-grid">
        {SHELF_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className="swatch"
            style={{ background: c, color: onAccent(c) }}
            title={c}
            aria-label={c}
            onClick={() => onPick(c)}
          >
            {value?.toLowerCase() === c.toLowerCase() && <Check size={14} strokeWidth={3} />}
          </button>
        ))}
      </div>
      <button type="button" className="menu-item" onClick={() => onPick(null)}>
        <span className="ellipsis">{t('shelves.noColor')}</span>
        {!value && <Check size={14} />}
      </button>
    </div>
  )
}
