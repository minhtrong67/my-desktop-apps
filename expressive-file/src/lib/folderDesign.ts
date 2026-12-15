/** Per-folder look (stored in settings.folderStyles): an optional colour and an optional Material Symbol drawn on the folder.
 *  The glyph path is kept inline, so listing a folder never needs the big symbol set - that is only loaded while the dialog is open. */
export interface Vec { p: string; w: number; h: number; /** y origin of the viewBox (Material Symbols use -960) */ o?: number }
export interface FolderDesign { color?: string; /** "sym:folder_open" */ icon?: string; vec?: Vec }

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const luminance = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** readable ink for a glyph drawn on `hex` */
export const onColor = (hex: string) => (luminance(hex) > 0.62 ? '#1D1B20' : '#FFFFFF');
export const validHexColor = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
