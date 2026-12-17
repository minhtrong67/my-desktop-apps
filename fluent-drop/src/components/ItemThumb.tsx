import { useState } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { iconFor, isImageName, toneFor } from '../lib/files'
import type { ShelfItem } from '../lib/types'

export function ItemThumb({ item, size = 32, fit = 'cover' }: { item: ShelfItem; size?: number; fit?: 'cover' | 'contain' }) {
  const [broken, setBroken] = useState(false)
  const Icon = iconFor(item)
  const showImage = item.kind === 'file' && item.path && isImageName(item.name) && !broken
  return (
    <span className="thumb" style={{ width: size, height: size }}>
      {showImage ? (
        <img
          src={convertFileSrc(item.path!)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{ objectFit: fit }}
          onError={() => setBroken(true)}
        />
      ) : (
        <Icon size={Math.round(size * 0.62)} color={toneFor(item)} strokeWidth={1.75} />
      )}
    </span>
  )
}
