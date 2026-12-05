import test from 'node:test';
import assert from 'node:assert/strict';
import { buildListeningStory, validDay } from '../src/listening-story.js';
const artists = { a: ['one', 'One', 'rock'], b: ['two', 'Two', 'pop'] };
function play(playedAt, trackId, minutes = 3) {
  const [artistId, artistName, genre] = artists[trackId] || ['', '', ''];
  return { playedAt, trackId, trackName: trackId.toUpperCase(), day: new Date(Date.parse(playedAt) + 3 * 3600000).toISOString().slice(0, 10), minutes, artistId, artistName, genre, albumId: trackId + '-album', albumName: trackId + ' album', coverUrl: '' };
}
const history = [
  play('2026-07-31T20:00:00Z', 'a'),
  play('2026-08-01T21:30:00Z', 'a'),
  play('2026-08-02T20:50:00Z', 'a'),
  play('2026-08-02T21:10:00Z', 'b', 4),
];

test('inclusive local dates, timestamp deduplication and first appearances use the full log', () => {
  const duplicate = play('2026-08-02T00:30:00+03:00', 'a');
  const story = buildListeningStory([...history, duplicate], { from: '2026-08-02', to: '2026-08-03' });
  assert.equal(story.total, 3);
  assert.equal(story.minutes, 10);
  assert.equal(story.firstPlays, 1);
  assert.equal(story.replayPlays, 2);
  assert.equal(story.tracks.length, 2);
  assert.equal(story.top.name, 'One');
  assert.equal(story.topShare, 2 / 3);
  assert.equal(story.fingerprint[6][0], 1); // Sunday 00:30, UTC+3
  assert.equal(story.fingerprint[6][23], 1);
  assert.equal(story.fingerprint[0][0], 1); // Monday 00:10, UTC+3
  assert.equal(story.fingerprint.flat().reduce((sum, x) => sum + x, 0), story.total);
});

test('identical timestamps count once and different timestamps preserve repeat listens', () => {
  const values = [play('2026-08-02T12:05:00Z', 'a'), play('2026-08-02T12:05:00Z', 'a'), play('2026-08-02T12:08:00Z', 'a')];
  const story = buildListeningStory(values, { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(story.total, 2);
  assert.equal(story.tracks[0].plays, 2);
  assert.equal(story.minutes, 6);
  assert.equal(story.firstPlays, 1);
  assert.equal(story.replayPlays, 1);
  assert.equal(story.buckets[0].firstPlays, 1);
  assert.equal(story.buckets[0].replayPlays, 1);
  assert.equal(new Set(story.selected.map(item => item.recordKey)).size, 2);
});

test('timestamp deduplication keeps the first source row even when track IDs differ', () => {
  const event = play('2026-08-02T12:05:00Z', 'a');
  const story = buildListeningStory([{ ...event, eventId: 'first' }, { ...play(event.playedAt, 'b'), eventId: 'second' }], { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(story.total, 1);
  assert.equal(story.tracks[0].id, 'a');
  assert.equal(story.firstPlays, 1);
  assert.equal(story.replayPlays, 0);
});

test('weekly buckets include empty intervals and expose clipped boundary dates', () => {
  const story = buildListeningStory(history, { from: '2026-08-01', to: '2026-08-31' }, 'week');
  assert.equal(story.buckets.length, 6);
  assert.deepEqual(story.buckets.map(b => b.plays), [2, 1, 0, 0, 0, 0]);
  assert.deepEqual([story.buckets[0].from, story.buckets[0].to, story.buckets[0].partial], ['2026-08-01', '2026-08-02', true]);
  assert.deepEqual([story.buckets.at(-1).from, story.buckets.at(-1).to, story.buckets.at(-1).partial], ['2026-08-31', '2026-08-31', true]);
  assert.equal(story.buckets.reduce((sum, b) => sum + b.firstPlays + b.replayPlays, 0), story.total);
  assert.equal(story.buckets.reduce((sum, b) => sum + Object.values(b.artistMinutes).reduce((a, x) => a + x, 0), 0), story.minutes);
});

test('monthly buckets cross year boundaries and preserve every selected event', () => {
  const values = [play('2025-12-31T20:59:00Z', 'a'), play('2025-12-31T21:01:00Z', 'b')];
  const story = buildListeningStory(values, { from: '2025-12-01', to: '2026-02-28' }, 'month');
  assert.deepEqual(story.buckets.map(b => [b.key, b.plays, b.partial]), [['2025-12-01', 1, false], ['2026-01-01', 1, false], ['2026-02-01', 0, false]]);
});

test('empty periods have zero rates and never invent a leading artist or rhythm', () => {
  const story = buildListeningStory(history, { from: '2026-09-01', to: '2026-09-30' });
  assert.equal(story.total, 0);
  assert.equal(story.top, null);
  assert.equal(story.topShare, 0);
  assert.equal(story.replayShare, 0);
  assert.equal(story.peakPart, null);
  assert.equal(story.peakWeekday, null);
  assert.equal(story.calendar.length, 30);
  assert.ok(story.calendar.every(day => day.plays === 0 && day.topTrack === null));
});

test('missing or invalid durations and genre tags do not create false listening hours', () => {
  const values = history.map(item => ({ ...item, genre: '', minutes: Number.NaN }));
  values.push({ ...values[0], playedAt: 'invalid date' });
  const story = buildListeningStory(values, { from: '2026-07-01', to: '2026-08-31' });
  assert.equal(story.total, 4);
  assert.equal(story.hours, 0);
  assert.equal(story.durationKnown, 0);
  assert.equal(story.taggedPlays, 0);
  assert.deepEqual(story.genres, []);
});

test('multi-year totals stay complete while the calendar is bounded; input is unchanged', () => {
  const before = JSON.stringify(history);
  const story = buildListeningStory(history, { from: '2020-01-01', to: '2026-08-31' }, 'month');
  assert.equal(story.total, 4);
  assert.equal(story.calendar.length, 366);
  assert.equal(story.calendar.at(-1).day, '2026-08-31');
  assert.equal(story.buckets.reduce((sum, b) => sum + b.plays, 0), 4);
  assert.equal(JSON.stringify(history), before);
});

test('invalid dates and backwards ranges are rejected', () => {
  assert.equal(validDay('2026-02-30'), false);
  assert.throws(() => buildListeningStory(history, { from: '2026-08-03', to: '2026-08-01' }), /valid date range/);
});

test('repeat streaks follow chronological order and stop at another track', () => {
  const values = ['a', 'a', 'b', 'a', 'a', 'a', 'b'].map((id, minute) => play(`2026-08-02T12:0${minute}:00Z`, id));
  const story = buildListeningStory([...values].reverse(), { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(story.longestStreak.trackId, 'a');
  assert.equal(story.longestStreak.plays, 3);
  assert.equal(story.longestStreak.firstPlayedAt, values[3].playedAt);
  assert.equal(story.longestStreak.lastPlayedAt, values[5].playedAt);
  assert.equal(story.longestStreak.distinctTimestamps, 3);
  assert.equal(story.longestStreak.tieCount, 1);
  assert.equal(story.longestStreak.clippedStart, false);
  assert.equal(story.longestStreak.clippedEnd, false);
});

test('repeat streaks discard duplicate timestamps and include the final run', () => {
  const values = [play('2026-08-02T12:00:00Z', 'b'), play('2026-08-02T12:01:00Z', 'a'), play('2026-08-02T12:01:00Z', 'a'), play('2026-08-02T12:02:00Z', 'a')];
  const story = buildListeningStory(values, { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(story.longestStreak.plays, 2);
  assert.equal(story.longestStreak.distinctTimestamps, 2);
  assert.deepEqual(story.longestStreak.timestamps, [{ playedAt: values[1].playedAt, entries: 1 }, { playedAt: values[3].playedAt, entries: 1 }]);
});

test('different seconds in the same minute remain distinct events', () => {
  const story = buildListeningStory([play('2026-08-02T12:01:05.123Z', 'a'), play('2026-08-02T12:01:35.456Z', 'a')], { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(story.total, 2);
  assert.equal(story.longestStreak.plays, 2);
});

test('repeated imports of two Home timestamps yield a streak of two, not twenty-six', () => {
  const values = ['2026-07-03T15:29:00Z', '2026-07-03T15:35:00Z'].flatMap(time => Array.from({ length: 13 }, () => play(time, 'a')));
  const story = buildListeningStory(values, { from: '2026-07-03', to: '2026-07-03' });
  assert.equal(story.total, 2);
  assert.equal(story.longestStreak.plays, 2);
});

test('date filters clip a streak, retain gaps and expose continuation outside the period', () => {
  const values = [play('2026-07-31T19:00:00Z', 'a'), play('2026-08-01T10:00:00Z', 'a'), play('2026-08-02T10:00:00Z', 'a'), play('2026-08-03T10:00:00Z', 'a')];
  const story = buildListeningStory(values, { from: '2026-08-01', to: '2026-08-02' });
  assert.equal(story.longestStreak.plays, 2);
  assert.equal(story.longestStreak.clippedStart, true);
  assert.equal(story.longestStreak.clippedEnd, true);
  assert.equal(buildListeningStory(values, { from: '2026-07-01', to: '2026-08-31' }).longestStreak.plays, 4);
});

test('tied streaks show the earliest run and report the number of ties', () => {
  const values = ['a', 'a', 'b', 'b'].map((id, minute) => play(`2026-08-02T12:0${minute}:00Z`, id));
  const run = buildListeningStory(values, { from: '2026-08-02', to: '2026-08-02' }).longestStreak;
  assert.equal(run.trackId, 'a');
  assert.equal(run.plays, 2);
  assert.equal(run.tieCount, 2);
});

test('single plays and empty windows do not invent a repeat streak', () => {
  const values = ['a', 'b', 'a'].map((id, minute) => play(`2026-08-02T12:0${minute}:00Z`, id));
  assert.equal(buildListeningStory(values, { from: '2026-08-02', to: '2026-08-02' }).longestStreak, null);
  assert.equal(buildListeningStory(values, { from: '2026-08-03', to: '2026-08-03' }).longestStreak, null);
});

test('weekly eras sum artist and track minutes and retain empty weeks', () => {
  const history = 'abcdefgh'.split('').flatMap((id, index) =>
    Array.from({ length: 8 - index }, (_, i) => ({
      ...play(`2026-01-06T${String(index).padStart(2, '0')}:${String(i).padStart(2, '0')}:00Z`, id),
      artistId: id,
      artistName: id,
    })));
  const story = buildListeningStory(history, { from: '2026-01-06', to: '2026-01-18' });
  assert.deepEqual(story.eraArtists.map(artist => artist.id), [...'abcdefg']);
  assert.deepEqual(story.buckets.map(week => week.plays), [36, 0]);
  assert.equal(story.buckets[0].artistMinutes.g, 6);
  assert.equal(story.buckets[0].artistMinutes.__other__, 3);
  assert.equal(story.buckets[0].trackMinutes.a, 24);
  assert.deepEqual(Object.keys(story.buckets[1].trackMinutes), []);
  assert.equal(story.buckets[0].partial, true);
});

test('daily and period leaders rank by minutes even when another track has more plays', () => {
  const sample = [
    { ...play('2026-08-02T10:00:00Z', 'a'), coverUrl: 'track-cover' },
    { ...play('2026-08-02T10:03:00Z', 'a'), coverUrl: 'track-cover' },
    ...['b', 'c', 'd'].map((id, i) => ({
      ...play(`2026-08-02T11:0${i}:00Z`, id, id === 'b' ? 8 : 4),
      albumId: 'shared', albumName: 'Shared album', coverUrl: 'cover', artistId: 'two', artistName: 'Two',
    })),
  ];
  const story = buildListeningStory(sample, { from: '2026-08-02', to: '2026-08-03' });
  assert.deepEqual(story.calendar[0], {
    day: '2026-08-02', plays: 5, minutes: 22, topTrack: { name: 'B', coverUrl: 'cover' },
  });
  assert.equal(story.calendar[1].plays, 0);
  assert.equal(story.eraTracks[0].id, 'b');
  assert.equal(story.albums[0].id, 'shared');
});

test('repeat records can have different winners by play count and minutes', () => {
  const short = ['12:00', '12:03', '12:06'].map(time => play(`2026-08-02T${time}:00Z`, 'a', 2));
  const long = ['12:09', '12:16'].map(time => play(`2026-08-02T${time}:00Z`, 'b', 7));
  const range = { from: '2026-08-02', to: '2026-08-02' };
  const story = buildListeningStory([...short, ...long], range);
  assert.equal(story.longestStreak.trackId, 'a');
  assert.equal(story.longestStreak.plays, 3);
  assert.equal(story.longestStreakByMinutes.trackId, 'b');
  assert.equal(story.longestStreakByMinutes.minutes, 14);
  assert.equal(buildListeningStory(short.map(event => ({ ...event, minutes: 0 })), range).longestStreakByMinutes, null);
});

test('album runs need different tracks, break on missing albums or gaps, and can cross weeks', () => {
  const entry = (time, id, album = 'album') => ({ ...play(time, id), albumId: album });
  const sample = [
    entry('2026-08-02T20:55:00Z', 'a'),
    entry('2026-08-02T21:02:00Z', 'b'),
    entry('2026-08-02T21:02:00Z', 'b'), // Duplicate source timestamp.
    entry('2026-08-02T21:32:00Z', 'a'), // Exactly 30 minutes still joins.
    entry('2026-08-02T22:03:00Z', 'a'), // New run, same track repeated.
    entry('2026-08-02T22:05:00Z', 'a'),
    entry('2026-08-02T22:07:00Z', 'b', ''),
    entry('2026-08-02T22:09:00Z', 'b'),
  ];
  const overall = buildListeningStory(sample, { from: '2026-08-02', to: '2026-08-03' });
  assert.equal(overall.total, 7);
  assert.deepEqual(overall.buckets.map(bucket => bucket.albumPlays), [1, 2]);
  assert.equal(overall.albumPlays, 3);
  assert.equal(overall.albumMinutes, 9);
  assert.deepEqual(overall.buckets.map(({ minutes, firstMinutes, albumMinutes }) => [minutes, firstMinutes, albumMinutes]), [[3, 3, 3], [18, 3, 6]]);
  const clipped = buildListeningStory(sample, { from: '2026-08-02', to: '2026-08-02' });
  assert.equal(clipped.albumPlays, 1);
});
