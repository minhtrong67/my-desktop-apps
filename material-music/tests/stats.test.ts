import { describe, expect, it } from 'vitest';
import { computeStats } from '../src/lib/stats';
import { track } from './helpers';

const DAY = 86_400_000;
const NOW = new Date(2026, 9, 25, 15, 0, 0).getTime();

describe('computeStats', () => {
  const a = track({ id: 'a', artist: 'A1' });
  const b = track({ id: 'b', artist: 'B1' });
  const byId = { a, b };
  const listens = [
    { id: 'a', at: NOW - 1000, sec: 200 },
    { id: 'a', at: NOW - DAY, sec: 200 },
    { id: 'b', at: NOW - 10 * DAY, sec: 100 },
    { id: 'gone', at: NOW - 1000, sec: 500 },
  ];
  it('counts only songs that still exist and respects the range', () => {
    const w = computeStats(listens, byId, 'week', NOW);
    expect(w.count).toBe(2);
    expect(w.seconds).toBe(400);
    expect(w.tracks[0]).toMatchObject({ n: 2 });
    expect(computeStats(listens, byId, 'month', NOW).count).toBe(3);
    expect(computeStats(listens, byId, 'all', NOW).artists.map((x) => x.name)).toEqual(['A1', 'B1']);
  });
  it('gives buckets oldest first, ending today (7 days, 30 days, 12 months)', () => {
    const w = computeStats(listens, byId, 'week', NOW).series;
    expect(w).toHaveLength(7);
    expect(w[6].n).toBe(1); // today: 'a' (the song that no longer exists is ignored)
    expect(w[5].n).toBe(1); // yesterday
    expect(computeStats(listens, byId, 'month', NOW).series).toHaveLength(30);
    const all = computeStats(listens, byId, 'all', NOW).series;
    expect(all).toHaveLength(12);
    expect(all[11].n).toBe(3); // this month
  });
  it('computes streak, peak hour, unique songs and the change against the previous period', () => {
    const s = computeStats(listens, byId, 'week', NOW);
    expect(s.streak).toBe(2); // today + yesterday
    expect(s.peakHour).toBe(14); // NOW - 1000 ms is 14:59:59
    expect(s.unique).toBe(1);
    expect(s.perDay).toBe(1);
    expect(s.delta).toBe(100); // 2 listens now, 1 in the 7 days before
    expect(computeStats(listens, byId, 'all', NOW).delta).toBeNull();
  });
  it('is empty-safe', () => {
    const s = computeStats([], {}, 'week', NOW);
    expect(s).toMatchObject({ count: 0, streak: 0, peakHour: null, perDay: 0, delta: null });
  });
});
