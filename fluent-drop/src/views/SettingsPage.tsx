import { useEffect, useState, type ReactNode } from 'react'
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
import {
  AppWindow, Bot, Check, Gauge, Hand, Languages, MonitorUp, MousePointer2, Palette, Pin,
  Power, RotateCcw, SunMoon, Timer, Trash2, Type, UserRound,
} from 'lucide-react'
import { Button, Segmented, Switch, cx } from '../components/ui'
import { MS_COLORS, onAccent } from '../lib/colors'
import { useApp } from '../lib/settings'

function Row({ icon, title, desc, children }: { icon: ReactNode; title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="row">
      <span className="row-icon">{icon}</span>
      <div className="row-text">
        <div className="row-title ellipsis">{title}</div>
        {desc && <div className="row-desc ellipsis">{desc}</div>}
      </div>
      <div className="row-control">{children}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      <div className="card-group">{children}</div>
    </section>
  )
}

export function SettingsPage() {
  const { t, settings: s, update, reset, accent } = useApp()
  const [autostart, setAutostart] = useState(false)

  useEffect(() => {
    isEnabled().then(setAutostart).catch(() => {})
  }, [])

  const toggleAutostart = async (v: boolean) => {
    setAutostart(v)
    try {
      if (v) await enable()
      else await disable()
    } catch {
      setAutostart(!v)
    }
  }

  return (
    <div className="page settings">
      <h1 className="page-title">{t('settings.title')}</h1>

      <Section title={t('sec.appearance')}>
        <Row icon={<Languages size={20} />} title={t('set.language')} desc={t('set.language.desc')}>
          <Segmented
            value={s.language}
            onChange={(language) => update({ language })}
            options={[
              { value: 'system', label: t('lang.system') },
              { value: 'en', label: t('lang.en') },
              { value: 'vi', label: t('lang.vi') },
            ]}
          />
        </Row>
        <Row icon={<SunMoon size={20} />} title={t('set.theme')} desc={t('set.theme.desc')}>
          <Segmented
            value={s.theme}
            onChange={(theme) => update({ theme })}
            options={[
              { value: 'light', label: t('theme.light') },
              { value: 'dark', label: t('theme.dark') },
              { value: 'system', label: t('theme.system') },
            ]}
          />
        </Row>
        <Row icon={<Type size={20} />} title={t('set.textSize')} desc={t('set.textSize.desc')}>
          <Segmented
            value={s.textSize}
            onChange={(textSize) => update({ textSize })}
            options={[
              { value: 'small', label: t('size.small') },
              { value: 'medium', label: t('size.medium') },
              { value: 'large', label: t('size.large') },
            ]}
          />
        </Row>

        <div className="row-block">
          <Row icon={<Palette size={20} />} title={t('set.accent')} desc={t('set.accent.desc')}>
            <span className="accent-now" style={{ background: accent }} />
            <Segmented
              value={s.accentAuto ? 'auto' : 'custom'}
              onChange={(v) => update({ accentAuto: v === 'auto' })}
              options={[
                { value: 'auto', label: t('set.accent.auto') },
                { value: 'custom', label: t('set.accent.custom') },
              ]}
            />
          </Row>
          <div className={cx('collapse', !s.accentAuto && 'open')}>
            <div className="collapse-inner">
              <div className="swatches-wrap">
                <div className="swatches" role="radiogroup" aria-label={t('set.accent.pick')}>
                  {MS_COLORS.map((c) => {
                    const on = s.accent.toLowerCase() === c.toLowerCase()
                    return (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        data-tip={c}
                        tabIndex={s.accentAuto ? -1 : 0}
                        className={cx('swatch', on && 'on')}
                        style={{ background: c, color: onAccent(c) }}
                        onClick={() => update({ accent: c, accentAuto: false })}
                      >
                        {on && <Check size={14} strokeWidth={3} />}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section title={t('sec.shelves')}>
        <Row icon={<Hand size={20} />} title={t('set.shake')} desc={t('set.shake.desc')}>
          <Switch checked={s.shakeEnabled} onChange={(shakeEnabled) => update({ shakeEnabled })} label={t('set.shake')} />
        </Row>
        {s.shakeEnabled && (
          <>
            <Row icon={<Gauge size={20} />} title={t('set.sensitivity')} desc={t('set.sensitivity.desc')}>
              <Segmented
                value={s.shakeSensitivity}
                onChange={(shakeSensitivity) => update({ shakeSensitivity })}
                options={[
                  { value: 'low', label: t('sens.low') },
                  { value: 'medium', label: t('sens.medium') },
                  { value: 'high', label: t('sens.high') },
                ]}
              />
            </Row>
            <Row icon={<MousePointer2 size={20} />} title={t('set.onlyDrag')} desc={t('set.onlyDrag.desc')}>
              <Switch checked={s.shakeOnlyWhileDragging} onChange={(shakeOnlyWhileDragging) => update({ shakeOnlyWhileDragging })} label={t('set.onlyDrag')} />
            </Row>
          </>
        )}
        <Row icon={<Pin size={20} />} title={t('set.onTop')} desc={t('set.onTop.desc')}>
          <Switch checked={s.shelfOnTop} onChange={(shelfOnTop) => update({ shelfOnTop })} label={t('set.onTop')} />
        </Row>
        <Row icon={<Trash2 size={20} />} title={t('set.removeAfterDrag')} desc={t('set.removeAfterDrag.desc')}>
          <Switch checked={s.removeAfterDrag} onChange={(removeAfterDrag) => update({ removeAfterDrag })} label={t('set.removeAfterDrag')} />
        </Row>
        <Row icon={<Timer size={20} />} title={t('set.keepClosed')} desc={t('set.keepClosed.desc')}>
          <Switch checked={s.keepClosedShelves} onChange={(keepClosedShelves) => update({ keepClosedShelves })} label={t('set.keepClosed')} />
        </Row>
      </Section>

      <Section title={t('sec.system')}>
        <Row icon={<MonitorUp size={20} />} title={t('set.windowMode')} desc={t('set.windowMode.desc')}>
          <Segmented
            value={s.windowMode}
            onChange={(windowMode) => update({ windowMode })}
            options={[
              { value: 'remember', label: t('mode.remember') },
              { value: 'maximized', label: t('mode.maximized') },
            ]}
          />
        </Row>
        <Row icon={<Power size={20} />} title={t('set.autostart')} desc={t('set.autostart.desc')}>
          <Switch checked={autostart} onChange={toggleAutostart} label={t('set.autostart')} />
        </Row>
        <Row icon={<AppWindow size={20} />} title={t('set.background')} desc={t('set.background.desc')}>
          <Switch checked={s.runInBackground} onChange={(runInBackground) => update({ runInBackground })} label={t('set.background')} />
        </Row>
        <Row icon={<RotateCcw size={20} />} title={t('settings.reset')} desc={t('settings.resetDesc')}>
          <Button onClick={reset}>{t('settings.resetBtn')}</Button>
        </Row>
      </Section>

      <Section title={t('sec.about')}>
        <div className="about">
          <img src="/icon.png" alt="" width={56} height={56} draggable={false} />
          <div className="about-text">
            <div className="about-name">Fluent Drop <span className="about-ver">v{__APP_VERSION__}</span></div>
            <div className="row-desc">{t('about.desc')}</div>
          </div>
        </div>
        <Row icon={<UserRound size={20} />} title={t('about.author')}><span className="value">minhtrong67</span></Row>
        <Row icon={<Bot size={20} />} title={t('about.ai')}><span className="value">Claude Sonnet 5.5</span></Row>
      </Section>
    </div>
  )
}
