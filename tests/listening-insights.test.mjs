import test from 'node:test';
import assert from 'node:assert/strict';
import { weekdayMinutes, replayCurve, releases } from '../src/listening-insights.js';

test('weekday minutes divide by all matching calendar days, including empty days', () => {
  const monday = { day: '2026-01-05', minutes: 60 };
  const days = weekdayMinutes({ range: { from: monday.day }, dayCount: 8, selected: [monday] });
  assert.deepEqual(days[0], { day: 'Mon', days: 2, minutes: 30 });
  assert.equal(days[6].minutes, 0);
  assert.equal(weekdayMinutes({ range: { from: monday.day }, dayCount: 1, selected: [] })[1].minutes, null);
});

test('replay cohort excludes duplicate events and tracks without full follow-up', () => {
  const times = Array.from({ length: 8 }, (_, i) => ({
    trackId: 'eligible', day: i < 4 ? '2026-02-01' : '2026-02-03',
    playedAt: `2026-02-0${i < 4 ? 1 : 3}T01:0${i}:00Z`,
  })).reverse();
  const bounds = [
    { trackId: 'last', day: '2026-07-01', playedAt: '2026-07-01T00:00:00Z' },
    { trackId: 'first', day: '2026-01-01', playedAt: '2026-01-01T00:00:00Z' },
  ];
  assert.equal(replayCurve([bounds[0], ...times.slice(1), times[1], bounds[1]]), null);
  const curve = replayCurve([bounds[0], ...times, bounds[1]]);
  assert.equal(curve.halfDay, 0);
  assert.equal(curve.points[1].median, .5);
  assert.equal(curve.points[2].median, 1);
  assert.equal(curve.points.at(-1).day, 120);
  const history = [bounds[0], ...times, bounds[1]];
  assert.deepEqual(replayCurve(history, { from: '2026-02-01', to: '2026-06-01' }), curve);
  assert.equal(replayCurve(history, { from: '2026-01-01', to: '2026-05-31' }), null);
  assert.equal(replayCurve(history, { from: '2026-02-02', to: '2026-07-01' }), null);
  const previousPlay = { trackId: 'eligible', day: '2026-01-29', playedAt: '2026-01-29T00:00:00Z' };
  assert.equal(replayCurve([bounds[0], ...times, previousPlay, bounds[1]], { from: '2026-02-01', to: '2026-07-01' }), null);
});

test('release bars count plays but duration medians count each track once', () => {
  const unique = Array.from({ length: 8 }, (_, i) => ({ trackId: String(i), releaseYear: 1998, minutes: i + 1 }));
  const result = releases([...unique, { ...unique[7] }, { releaseYear: 1998, trackId: 'unknown', minutes: 0 }]);
  assert.equal(result.counts.get(1998), 10);
  assert.equal(result.tracks.length, 8);
  assert.equal(result.tracks[7].plays, 2);
  assert.deepEqual(result.decades, [{ year: 1990, minutes: 4.5, tracks: 8 }]);
});
