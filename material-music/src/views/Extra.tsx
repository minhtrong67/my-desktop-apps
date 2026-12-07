import { useMemo, useState } from 'react';
import { getActiveLang, tr } from '../lib/i18n';
import { Button, Chip, Icon, IconButton, Segmented } from '../components/ui';
import { Collection, PageHeader } from '../components/Collection';
import { Cover } from '../components/Cover';
import { useDerived, useStore } from '../lib/store';
import { ruleTracks } from '../lib/smart';
import { findDuplicateGroups } from '../lib/duplicates';
import { computeStats, type StatsRange } from '../lib/stats';
import { reveal } from '../lib/tauri';
import { SHAPE_CIRCLE, SHAPE_COOKIE, SHAPE_SQUIRCLE } from '../lib/shapes';
import { fmtLong, fmtSize } from '../lib/utils';

/* ───────────── user-made smart playlist ───────────── */

export function SmartListView({ id }: { id: string }) {
  const list = useStore((s) => s.smartLists.find((l) => l.id === id));
  const byId = useStore((s) => s.byId);
  const plays = useStore((s) => s.plays);
  const liked = useStore((s) => s.liked);
  const { openDialog, deleteSmartList } = useStore.getState();
  const tracks = useMemo(() => (list ? ruleTracks(list.rules, byId, plays, liked) : []), [list, byId, plays, liked]);
  if (!list) return <div className="p-8 text-on-surface-variant">{tr('playlistNotFound')}</div>;
  const actions = (
    <>
      <Button variant="text" icon="edit" onClick={() => openDialog({ type: 'smartEditor', id })}>{tr('edit')}</Button>
      <Button variant="text" danger icon="delete" onClick={() => openDialog({ type: 'confirm', title: tr('deletePlaylistQ'), text: tr('deletePlaylistText2', { name: list.name }), confirmLabel: tr('delete'), danger: true, onConfirm: () => deleteSmartList(id) })}>{tr('delete')}</Button>
    </>
  );
  return <Collection viewKey={`smartlist-${id}`} title={list.name} kind={tr('smartCustomKind')} subtitle={tr('smartHint')} tracks={tracks} icon="wand" actions={actions} emptyText={tr('smartEmpty')} />;
}

/* ───────────── statistics ───────────── */

function Kpi({ icon, value, label, tone }: { icon: string; value: string | number; label: string; tone: 'secondary' | 'tertiary' | 'primary' }) {
  const cls = { secondary: 'bg-secondary-container text-on-secondary-container', tertiary: 'bg-tertiary-container text-on-tertiary-container', primary: 'bg-surface-container-high text-on-surface' }[tone];
  return (
    <div className={`rounded-[28px] p-5 min-w-0 ${cls}`}>
      <Icon name={icon} size={22} className="opacity-80" />
      <div className="mt-3 text-headline-sm tabular-nums truncate">{value}</div>
      <div className="text-body-md opacity-75 truncate">{label}</div>
    </div>
  );
}

const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;

export function StatsView() {
  const listens = useStore((s) => s.listens);
  const byId = useStore((s) => s.byId);
  const playTracks = useStore((s) => s.playTracks);
  const [range, setRange] = useState<StatsRange>('week');
  const stats = useMemo(() => computeStats(listens, byId, range), [listens, byId, range]);
  const lang = getActiveLang() === 'vi' ? 'vi-VN' : 'en-US';
  const maxBucket = Math.max(1, ...stats.series.map((d) => d.n));
  const maxHour = Math.max(1, ...stats.hours);
  const [first, ...rest] = stats.tracks;
  const maxArtist = stats.artists[0]?.n ?? 1;
  const label = (from: number, i: number) => {
    const d = new Date(from);
    if (range === 'all') return d.toLocaleDateString(lang, { month: 'short' });
    if (range === 'week') return d.toLocaleDateString(lang, { weekday: 'short' });
    return i % 5 === 0 || i === stats.series.length - 1 ? String(d.getDate()) : '';
  };

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader title={tr('navStats')} subtitle={tr('statsSub')}>
        <Segmented value={range} onChange={setRange} options={[{ value: 'week', label: tr('statsWeek') }, { value: 'month', label: tr('statsMonth') }, { value: 'all', label: tr('statsAll') }]} />
      </PageHeader>
      {!listens.length ? (
        <div className="flex flex-col items-center justify-center text-center px-8 py-24 animate-fade-in">
          <div className="w-28 h-28 bg-primary-container text-on-primary-container flex items-center justify-center mb-5" style={{ clipPath: SHAPE_COOKIE }}><Icon name="bar_chart" size={48} /></div>
          <h2 className="text-title-lg mb-1">{tr('statsEmptyTitle')}</h2>
          <p className="text-body-lg text-on-surface-variant max-w-md">{tr('statsEmptyText')}</p>
        </div>
      ) : (
        <div className="px-8 pb-10 stagger">
          {/* hero */}
          <section className="relative overflow-hidden rounded-[40px] bg-primary-container text-on-primary-container p-7 sm:p-9">
            <div className="absolute -right-10 -top-12 w-56 h-56 bg-primary/15 pointer-events-none" style={{ clipPath: SHAPE_COOKIE }} aria-hidden />
            <div className="absolute right-24 bottom-[-52px] w-40 h-40 bg-tertiary/20 pointer-events-none" style={{ clipPath: SHAPE_SQUIRCLE }} aria-hidden />
            <div className="relative">
              <div className="text-label-lg opacity-75">{tr('statsTime')}</div>
              <div className="mt-1 text-display-sm sm:text-display-md font-medium tabular-nums leading-tight">{stats.count ? fmtLong(stats.seconds) : '—'}</div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-label-lg">
                <span className="h-8 px-3 rounded-full bg-on-primary-container/10 inline-flex items-center gap-1.5"><Icon name="play_arrow" size={16} />{tr('nPlays', { n: stats.count })}</span>
                {stats.delta !== null && (
                  <span className="h-8 px-3 rounded-full bg-on-primary-container/10 inline-flex items-center gap-1.5">
                    <Icon name={stats.delta >= 0 ? 'trending_up' : 'trending_down'} size={16} />
                    {stats.delta > 0 ? '+' : ''}{stats.delta}% <span className="opacity-70 font-normal">{tr('statsVsPrev')}</span>
                  </span>
                )}
              </div>
            </div>
          </section>

          <div className="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi icon="music_note" value={stats.unique} label={tr('statsUnique')} tone="secondary" />
            <Kpi icon="calendar" value={stats.perDay || '—'} label={tr('statsPerDay')} tone="tertiary" />
            <Kpi icon="bolt" value={tr('statsStreakDays', { n: stats.streak })} label={tr('statsStreak')} tone="primary" />
            <Kpi icon="schedule" value={stats.peakHour === null ? '—' : hourLabel(stats.peakHour)} label={tr('statsPeak')} tone="secondary" />
          </div>

          {/* activity */}
          <section className="mt-4 rounded-[32px] bg-surface-container p-6">
            <h2 className="text-title-md mb-5">{tr('statsActivity')}</h2>
            <div className={`flex items-end h-44 ${range === 'month' ? 'gap-1' : 'gap-2.5'}`}>
              {stats.series.map((d, i) => {
                const top = d.n > 0 && d.n === maxBucket;
                return (
                  <div key={d.from} className="group relative flex-1 h-full flex flex-col items-center justify-end gap-2 min-w-0" title={`${new Date(d.from).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: range === 'all' ? 'numeric' : undefined })}: ${d.n}`}>
                    <div
                      className={`w-full max-w-[44px] rounded-full origin-bottom transition-[height,background-color] duration-700 ease-emphasized ${top ? 'bg-primary' : d.n ? 'bg-primary/55 group-hover:bg-primary' : 'bg-surface-container-highest'}`}
                      style={{ height: `${Math.max(range === 'month' ? 6 : 10, (d.n / maxBucket) * 82)}%`, transitionDelay: `${i * 12}ms` }}
                    />
                    <span className="h-4 text-label-sm text-on-surface-variant capitalize whitespace-nowrap">{label(d.from, i)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* hours */}
          <section className="mt-4 rounded-[32px] bg-surface-container p-6">
            <h2 className="text-title-md mb-4">{tr('statsHours')}</h2>
            <div className="grid grid-cols-12 sm:grid-cols-24 gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(22px, 1fr))' }}>
              {stats.hours.map((n, h) => (
                <div key={h} title={`${hourLabel(h)}: ${n}`} className="aspect-square rounded-lg bg-tertiary transition-opacity duration-500" style={{ opacity: n ? 0.18 + (n / maxHour) * 0.82 : 0.07 }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-label-sm text-on-surface-variant"><span>00:00</span><span>12:00</span><span>23:00</span></div>
          </section>

          <div className="mt-4 grid gap-4 grid-cols-1 xl:grid-cols-2">
            <section className="rounded-[32px] bg-surface-container p-3">
              <h2 className="text-title-md px-3 pt-3 pb-2">{tr('statsTopSongs')}</h2>
              {!first && <div className="px-3 py-6 text-on-surface-variant text-body-md">{tr('statsNothingYet')}</div>}
              {first && (
                <button onClick={() => playTracks(stats.tracks.map((x) => x.track.id), 0)} className="ripple w-full text-left rounded-[28px] bg-secondary-container text-on-secondary-container p-3 flex items-center gap-4 mb-1">
                  <Cover track={first.track} className="w-20 h-20 shrink-0" iconSize={32} style={{ clipPath: SHAPE_COOKIE }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-label-md uppercase tracking-wide opacity-70">{tr('statsTopNo1')}</span>
                    <span className="block truncate text-title-lg">{first.track.title}</span>
                    <span className="block truncate text-body-md opacity-75">{first.track.artist}</span>
                  </span>
                  <span className="text-label-lg tabular-nums pr-2">{tr('nPlays', { n: first.n })}</span>
                </button>
              )}
              {rest.map(({ track, n }, i) => (
                <button key={track.id} onClick={() => playTracks(stats.tracks.map((x) => x.track.id), i + 1)} className="ripple w-full h-16 px-3 rounded-2xl flex items-center gap-3 text-left hover:bg-on-surface/[.08]">
                  <span className="w-6 text-center text-label-lg text-on-surface-variant tabular-nums">{i + 2}</span>
                  <Cover track={track} className="w-11 h-11 rounded-xl shrink-0" iconSize={20} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-lg">{track.title}</span>
                    <span className="block truncate text-body-sm text-on-surface-variant">{track.artist}</span>
                  </span>
                  <span className="text-label-lg text-on-surface-variant tabular-nums text-right">{tr('nPlays', { n })}</span>
                </button>
              ))}
            </section>
            <section className="rounded-[32px] bg-surface-container p-3 self-start">
              <h2 className="text-title-md px-3 pt-3 pb-2">{tr('statsTopArtists')}</h2>
              {stats.artists.length === 0 && <div className="px-3 py-6 text-on-surface-variant text-body-md">{tr('statsNothingYet')}</div>}
              {stats.artists.map((a, i) => (
                <div key={a.name} className="h-16 px-3 flex items-center gap-3">
                  <span className={`w-11 h-11 shrink-0 flex items-center justify-center text-title-md ${i === 0 ? 'bg-primary text-on-primary' : 'bg-tertiary-container text-on-tertiary-container'}`} style={{ clipPath: i === 0 ? SHAPE_COOKIE : SHAPE_CIRCLE }}>{a.name.trim().charAt(0).toUpperCase() || '♪'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-lg">{a.name}</span>
                    <span className="block h-1.5 mt-1.5 rounded-full bg-surface-container-highest overflow-hidden"><span className="block h-full rounded-full bg-tertiary transition-[width] duration-700 ease-emphasized" style={{ width: `${(a.n / maxArtist) * 100}%` }} /></span>
                  </span>
                  <span className="text-label-lg text-on-surface-variant tabular-nums w-16 text-right">{tr('nPlays', { n: a.n })}</span>
                </div>
              ))}
            </section>
          </div>
          <p className="mt-5 text-body-sm text-on-surface-variant flex items-center gap-2"><Icon name="info" size={16} />{tr('statsFootnote')}</p>
        </div>
      )}
    </div>
  );
}

/* ───────────── duplicates ───────────── */

export function DuplicatesView() {
  const { all } = useDerived();
  const mergeDuplicates = useStore((s) => s.mergeDuplicates);
  const openDialog = useStore((s) => s.openDialog);
  const showToast = useStore((s) => s.showToast);
  const groups = useMemo(() => findDuplicateGroups(all, [tr('unknownArtist', undefined, 'en'), tr('unknownArtist', undefined, 'vi')]), [all]);
  const extras = groups.reduce((a, g) => a + g.length - 1, 0);

  const keepBest = () =>
    openDialog({
      type: 'confirm', title: tr('dupMergeAllQ'), text: tr('dupMergeAllText', { n: extras }), confirmLabel: tr('dupMergeAll'), danger: true,
      onConfirm: () => { mergeDuplicates(groups.map((g) => g.map((t) => t.id))); showToast(tr('dupMerged', { n: extras }), undefined, undefined, 'success'); },
    });
  const keepOne = (g: string[], keep: string) => {
    mergeDuplicates([[keep, ...g.filter((x) => x !== keep)]]);
    showToast(tr('dupMerged', { n: g.length - 1 }), undefined, undefined, 'success');
  };

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader title={tr('dupTitle')} subtitle={groups.length ? tr('dupSummary', { g: groups.length, n: extras }) : undefined}>
        <Button danger icon="merge" disabled={!groups.length} onClick={keepBest}>{tr('dupMergeAll')}</Button>
      </PageHeader>
      <p className="px-8 pb-3 text-body-md text-on-surface-variant flex items-center gap-2"><Icon name="info" size={16} />{tr('dupNote')}</p>
      {!groups.length ? (
        <div className="flex flex-col items-center justify-center text-center px-8 py-24 animate-fade-in">
          <div className="w-24 h-24 rounded-[32px] bg-primary-container text-on-primary-container flex items-center justify-center mb-5"><Icon name="copy_check" size={48} /></div>
          <h2 className="text-title-lg mb-1">{tr('dupNoneTitle')}</h2>
          <p className="text-body-lg text-on-surface-variant max-w-md">{tr('dupNoneText')}</p>
        </div>
      ) : (
        <div className="px-8 pb-10 space-y-4 stagger">
          {groups.map((g) => {
            const ids = g.map((t) => t.id);
            return (
              <section key={ids.join('|')} className="rounded-3xl bg-surface-container overflow-hidden">
                <div className="px-5 pt-4 pb-2 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-title-md">{g[0].title}</div>
                    <div className="truncate text-body-md text-on-surface-variant">{g[0].artist} • {tr('dupCopies', { n: g.length })}</div>
                  </div>
                </div>
                {g.map((t, i) => (
                  <div key={t.id} className="px-4 py-2 flex items-center gap-3 border-t border-outline-variant/40">
                    <Cover track={t} className="w-11 h-11 rounded-xl shrink-0" iconSize={20} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 h-6 inline-flex items-center rounded-md bg-secondary-container text-on-secondary-container text-label-md uppercase">{t.format}</span>
                        {t.bitrate > 0 && <span className="text-label-md text-on-surface-variant">{t.bitrate} kbps</span>}
                        <span className="text-label-md text-on-surface-variant">{fmtSize(t.size)}</span>
                        {i === 0 && <Chip icon="check" selected>{tr('dupBest')}</Chip>}
                      </div>
                      <div className="text-body-sm text-on-surface-variant break-all line-clamp-1 mt-0.5" title={t.path}>{t.path}</div>
                    </div>
                    <IconButton icon="folder_open" title={tr('showInFolder')} onClick={() => reveal(t.path).catch(() => showToast(tr('openFolderFail'), undefined, undefined, 'error'))} />
                    {i > 0 && <Button variant="tonal" icon="check" onClick={() => keepOne(ids, t.id)}>{tr('dupKeepThis')}</Button>}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
