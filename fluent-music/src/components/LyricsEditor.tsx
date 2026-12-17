import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tr } from '../lib/i18n';
import { engine } from '../lib/audio';
import { Button, Modal } from './ui';

const stamp = (s: number) => `[${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}]`;

/** Type, paste, import or time-stamp the lyrics of the current song; saved as a .lrc file next to it */
export function LyricsEditor({ initial, onSave, onClose }: { initial: string; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(initial);
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  /** puts the playback time at the start of the cursor's line, then moves to the next line */
  const stampLine = () => {
    const el = area.current!;
    const start = text.lastIndexOf('\n', el.selectionStart - 1) + 1;
    const found = text.indexOf('\n', start);
    const end = found < 0 ? text.length : found;
    const line = stamp(engine.audio.currentTime) + text.slice(start, end).replace(/^(\[\d+:\d+(?:[.:]\d+)?\])+/, '');
    setText(text.slice(0, start) + line + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + line.length + 1;
    });
  };

  return createPortal(
    // keys typed here must not reach the player shortcuts
    <div className="relative z-[60]" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}>
      <Modal
        wide title={tr('lyricsEdit')} onClose={onClose}
        actions={<>
          <Button icon="upload_file" onClick={() => file.current?.click()}>{tr('lyricsImport')}</Button>
          <Button icon="timer" onClick={stampLine}>{tr('lyricsStamp')}</Button>
          <Button onClick={onClose}>{tr('lyricsCancel')}</Button>
          <Button variant="filled" icon="save" disabled={!text.trim()} onClick={() => onSave(text)}>{tr('lyricsSaveLrc')}</Button>
        </>}
      >
        <p className="mb-2 text-body-sm text-on-surface-variant">{tr('lyricsEditHint')}</p>
        <textarea ref={area} autoFocus spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} className="w-full h-[45vh] resize-none rounded-lg bg-ctl border border-card-stroke p-3 text-body-md text-on-surface focus-ring" />
        <input ref={file} type="file" accept=".lrc,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((s) => setText(s.replace(/^\uFEFF/, ''))); e.target.value = ''; }} />
      </Modal>
    </div>,
    document.body,
  );
}
