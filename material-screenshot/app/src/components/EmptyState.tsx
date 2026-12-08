import { ClipboardPaste, FolderOpen, Image as ImageIcon, MonitorUp, Sparkles, Clock } from 'lucide-react'
import { useT } from '../lib/i18n'
import { Button } from './ui/Button'
import { Cookie } from './ui/Loader'

interface Props { onOpen: () => void; onPaste: () => void; onCapture: () => void; onSample: () => void; recent: string[]; onRecent: (p: string) => void; canCapture: boolean }

export function EmptyState({ onOpen, onPaste, onCapture, onSample, recent, onRecent, canCapture }: Props) {
  const t = useT()
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 px-6 py-8 text-center">
      <div className="relative flex h-40 w-40 items-center justify-center anim-pop">
        <Cookie lobes={12} amp={0.06} className="spin-a absolute inset-0 h-full w-full text-primary-container" />
        <Cookie lobes={8} amp={0.09} className="spin-b absolute inset-6 h-[calc(100%-3rem)] w-[calc(100%-3rem)] text-tertiary-container" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-[28px] bg-primary text-on-primary elev-3">
          <ImageIcon size={38} strokeWidth={1.8} />
          <Sparkles size={22} className="absolute -right-2 -top-2 text-tertiary" fill="currentColor" />
        </div>
      </div>
      <div className="stagger flex max-w-xl flex-col items-center gap-3">
        <h1 className="text-[2.1rem] font-bold leading-[1.1] tracking-tight text-on-surface" style={{ ['--i' as string]: 1 }}>{t('emptyT')}</h1>
        <p className="text-[0.95rem] leading-relaxed text-on-surface-variant" style={{ ['--i' as string]: 2 }}>{t('emptyH')}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5" style={{ ['--i' as string]: 3 }}>
          <Button variant="filled" size="lg" icon={FolderOpen} onClick={onOpen}>{t('open')}</Button>
          <Button variant="tonal" size="lg" icon={ClipboardPaste} onClick={onPaste}>{t('paste')}</Button>
          {canCapture && <Button variant="tertiary" size="lg" icon={MonitorUp} onClick={onCapture}>{t('capture')}</Button>}
        </div>
        <button type="button" onClick={onSample} className="sl morph mt-1 px-4 py-2 text-[0.85rem] font-medium text-primary" style={{ ['--i' as string]: 4 }}>{t('sample')}</button>
        <p className="text-[0.8rem] text-on-surface-variant" style={{ ['--i' as string]: 5 }}><kbd>Ctrl</kbd> + <kbd>V</kbd> · {t('tipDrop')}</p>
      </div>
      {recent.length > 0 && (
        <div className="anim-up w-full max-w-xl rounded-3xl bg-surface-container p-3 text-left" style={{ animationDelay: '.3s' }}>
          <div className="mb-1 flex items-center gap-2 px-2 text-[0.75rem] font-semibold uppercase tracking-wider text-on-surface-variant"><Clock size={14} />{t('recent')}</div>
          {recent.slice(0, 4).map((p) => (
            <button key={p} type="button" onClick={() => onRecent(p)} className="sl press flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left">
              <ImageIcon size={16} className="text-primary" /><span className="min-w-0 flex-1 truncate text-[0.85rem]">{p.split(/[\\/]/).pop()}</span>
              <span className="hidden max-w-[40%] truncate text-[0.72rem] text-on-surface-variant sm:block">{p.replace(/[\\/][^\\/]*$/, '')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
