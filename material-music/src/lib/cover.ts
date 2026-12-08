import { useEffect, useState } from 'react';
import { getCover, assetUrl } from './tauri';
import type { Track } from './types';

/** Ảnh bìa dự phòng cho bài cũ chưa có trường `cover` (khóa theo id bài hát, không theo thư mục/album) */
const legacy = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>();
let active = 0;
const waiters: Array<() => void> = [];

async function limited<T>(fn: () => Promise<T>): Promise<T> {
  while (active >= 4) await new Promise<void>((r) => waiters.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiters.shift()?.();
  }
}

/** string = có ảnh, null = chắc chắn không có, undefined = chưa biết (bài cũ) */
export function coverUrlOf(t: Track): string | null | undefined {
  if (t.cover) return assetUrl(t.cover);
  if (t.cover === '') return null;
  return undefined;
}

export function loadCover(t: Track): Promise<string | null> {
  if (legacy.has(t.id)) return Promise.resolve(legacy.get(t.id)!);
  let p = pending.get(t.id);
  if (!p) {
    p = limited(() => getCover(t.path, false))
      .then((r) => {
        const u = r ? assetUrl(r.file) : null;
        legacy.set(t.id, u); // chỉ nhớ kết quả thật; lỗi tạm thời sẽ không bị nhớ
        return u;
      })
      .catch(() => null)
      .finally(() => pending.delete(t.id));
    pending.set(t.id, p);
  }
  return p;
}

/** Ghi lại tệp ảnh bìa nếu bộ nhớ đệm đã bị xóa */
/** Re-extract the cover into the current cache folder; resolves with the cached file path (or null) */
export const restoreCover = (t: Track) => getCover(t.path, false).then((r) => r?.file ?? null).catch(() => null);

export function useCover(t: Track | undefined, enabled = true): string | null {
  const direct = t ? coverUrlOf(t) : null;
  const [lazy, setLazy] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!t || !enabled || direct !== undefined) return;
    let alive = true;
    loadCover(t).then((u) => alive && setLazy({ id: t.id, url: u }));
    return () => {
      alive = false;
    };
     
  }, [t?.id, enabled, direct]);
  if (!t) return null;
  if (direct !== undefined) return direct;
  if (lazy && lazy.id === t.id) return lazy.url;
  return legacy.get(t.id) ?? null;
}

/** Lấy màu chủ đạo từ ảnh bìa (dùng cho Dynamic Color) */
const seedCache = new Map<string, string | null>();
const mcu = () => import('@material/material-color-utilities');
mcu(); // warm the chunk up so the first song change is not delayed by loading it
/** Read the colour of a song ahead of time (the next one in the queue) so the switch is instant */
export function prefetchSeed(t: Track | undefined) { if (t && !seedCache.has(t.id)) void seedFromCover(t); }
export async function seedFromCover(t: Track): Promise<string | null> {
  if (seedCache.has(t.id)) return seedCache.get(t.id)!;
  let url: string | null = null;
  try {
    const res = await getCover(t.path, true);
    if (!res?.dataUrl) {
      seedCache.set(t.id, null);
      return null;
    }
    url = res.dataUrl;
    const img = new Image();
    img.src = url;
    await img.decode();
    const { QuantizerCelebi, Score, hexFromArgb } = await mcu();
    // a 48 px copy is plenty to find the dominant colour and ~50x cheaper than the full-size artwork
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, 48, 48);
    const d = ctx.getImageData(0, 0, 48, 48).data;
    const px: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 255) px.push(((255 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) >>> 0);
    const hex = hexFromArgb(Score.score(QuantizerCelebi.quantize(px, 64))[0]);
    seedCache.set(t.id, hex);
    return hex;
  } catch {
    return null; // lỗi tạm thời: không nhớ để lần sau thử lại
  }
}
