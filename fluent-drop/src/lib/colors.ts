/** Windows accent palette (the 48 colors from Settings > Personalization > Colors). */
export const MS_COLORS: string[] = [
  '#FFB900', '#FF8C00', '#F7630C', '#CA5010', '#DA3B01', '#EF6950', '#D13438', '#FF4343',
  '#E74856', '#E81123', '#EA005E', '#C30052', '#E3008C', '#BF0077', '#C239B3', '#9A0089',
  '#0078D7', '#0063B1', '#8E8CD8', '#6B69D6', '#8764B8', '#744DA9', '#B146C2', '#881798',
  '#0099BC', '#2D7D9A', '#00B7C3', '#038387', '#00B294', '#018574', '#00CC6A', '#10893E',
  '#7A7574', '#5D5A58', '#68768A', '#515C6B', '#567C73', '#486860', '#498205', '#107C10',
  '#767676', '#4C4A48', '#69797E', '#4A5459', '#647C64', '#525E54', '#847545', '#7E735F',
]

/** Colors offered for a shelf. */
export const SHELF_COLORS: string[] = [
  '#0078D4', '#00B7C3', '#10893E', '#FFB900', '#F7630C',
  '#E81123', '#E3008C', '#8764B8', '#7A7574',
]

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Readable text color on top of an accent fill. */
export function onAccent(hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#000000' : '#FFFFFF'
}

export function isHex(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v)
}
