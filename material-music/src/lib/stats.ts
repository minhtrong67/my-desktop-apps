import type { Listen, Track } from './types';

export type StatsRange = 'week' | 'month' | 'all';

const DAY = 86400000;

export interface Stats {
  count: number;
  /** total seconds of the songs that were heard */
  seconds: number;
  /** different songs heard */
  unique: number;
  /** average listens per active day */
  perDay: number;
  /** change of the listen count against the previous period of the same length (null for "all time") */
  delta: number | null;
  /** consecutive days with at least one listen, counted back from today (or yesterday) */
  streak: number;
  /** 0..23: the hour of the day with the most listens, null when there is no data */
  peakHour: number | null;
  /** listens per hour of the day */
  hours: number[];
  tracks: { track: Track; n: number }[];
  artists: { name: string; n: number }[];
  /** chart buckets, oldest first: 7 days, 30 days, or 12 months for "all time" */
  series: { from: number; n: number }[];
}

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function computeStats(listens: Listen[], byId: Record<string, Track>, range: StatsRange, now = Date.now()): Stats {
  const span = range === 'week' ? 7 : range === 'month' ? 30 : 0;
  const since = span ? startOfDay(now) - (span - 1) * DAY : 0;
  const valid = listens.filter((l) => byId[l.id]);
  const inRange = valid.filter((l) => l.at >= since);
  const perTrack = new Map<string, number>();
  const perArtist = new Map<string, number>();
  const days = new Set<number>();
  const hours = new Array<number>(24).fill(0);
  let seconds = 0;
  for (const l of inRange) {
    perTrack.set(l.id, (perTrack.get(l.id) ?? 0) + 1);
    const a = byId[l.id].artist;
    perArtist.set(a, (perArtist.get(a) ?? 0) + 1);
    seconds += l.sec;
    days.add(startOfDay(l.at));
    hours[new Date(l.at).getHours()]++;
  }
  const top = <T,>(m: Map<string, number>, map: (k: string, n: number) => T) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => map(k, n));

  let delta: number | null = null;
  if (span) {
    const prev = valid.filter((l) => l.at >= since - span * DAY && l.at < since).length;
    delta = prev ? Math.round(((inRange.length - prev) / prev) * 100) : null;
  }

  // streak: today may still be empty, so start from yesterday in that case
  const allDays = new Set(valid.map((l) => startOfDay(l.at)));
  let cursor = startOfDay(now);
  if (!allDays.has(cursor)) cursor -= DAY;
  let streak = 0;
  while (allDays.has(cursor)) {
    streak++;
    cursor -= DAY;
  }

  let series: Stats['series'];
  if (span) {
    const counts = new Map<number, number>();
    for (const l of inRange) counts.set(startOfDay(l.at), (counts.get(startOfDay(l.at)) ?? 0) + 1);
    series = Array.from({ length: span }, (_, i) => {
      const from = startOfDay(now) - (span - 1 - i) * DAY;
      return { from, n: counts.get(from) ?? 0 };
    });
  } else {
    const d = new Date(now);
    series = Array.from({ length: 12 }, (_, i) => {
      const from = new Date(d.getFullYear(), d.getMonth() - (11 - i), 1).getTime();
      const to = new Date(d.getFullYear(), d.getMonth() - (10 - i), 1).getTime();
      return { from, n: valid.filter((l) => l.at >= from && l.at < to).length };
    });
  }

  const peak = Math.max(...hours);
  return {
    count: inRange.length,
    seconds,
    unique: perTrack.size,
    perDay: days.size ? Math.round((inRange.length / days.size) * 10) / 10 : 0,
    delta,
    streak,
    peakHour: peak > 0 ? hours.indexOf(peak) : null,
    hours,
    tracks: top(perTrack, (id, n) => ({ track: byId[id], n })),
    artists: top(perArtist, (name, n) => ({ name, n })),
    series,
  };
}
