// Custom Fluent title bar: drag region (data-tauri-drag-region), caption buttons, maximised state.
import { currentWindow, inTauri } from './io.js';

const MAX_PATH = 'M2.5 2.5h7v7h-7z M.5 7.5v-7h7';  // "restore" glyph (two overlapping squares)
const BOX_PATH = 'M.5.5h9v9h-9z';                  // "maximize" glyph

export function initTitlebar({ onClose, labels }) {
  const root = document.documentElement;
  if (!inTauri) { $('caption').hidden = true; return { setLabels() {} }; }
  const w = currentWindow();
  root.classList.add('has-tb', 'win-active');
  const bMin = $('cap-min'), bMax = $('cap-max'), bClose = $('cap-close'), glyph = $('cap-max-p');
  let maxed = false;

  const setLabels = (l) => {
    bMin.setAttribute('aria-label', l.min);
    bClose.setAttribute('aria-label', l.close);
    bMax.setAttribute('aria-label', maxed ? l.restore : l.max);
    setLabels.l = l;
  };
  setLabels(labels);

  const sync = async () => {
    try { maxed = await w.isMaximized(); } catch { return; }
    root.classList.toggle('win-max', maxed);
    glyph.setAttribute('d', maxed ? MAX_PATH : BOX_PATH);
    if (setLabels.l) bMax.setAttribute('aria-label', maxed ? setLabels.l.restore : setLabels.l.max);
    if (window.__fitAfterResize) window.__fitAfterResize();
  };
  let t;
  try { w.onResized(() => { clearTimeout(t); t = setTimeout(sync, 60); }); } catch { /* ignore */ }
  try { w.onFocusChanged(({ payload }) => root.classList.toggle('win-active', !!payload)); } catch { /* ignore */ }
  bMin.addEventListener('click', () => w.minimize().catch(() => {}));
  bMax.addEventListener('click', () => w.toggleMaximize().then(sync).catch(() => {}));
  bClose.addEventListener('click', () => onClose());
  sync();
  return { setLabels, sync };
}
const $ = (id) => document.getElementById(id);
