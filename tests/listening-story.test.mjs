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
  assert.equal(story.buckets.reduce((sum, b) => sum + Object.values(b.artists).reduce((a, x) => a + x, 0), 0), story.total);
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
  assert.ok(story.calendar.every(day => day.plays === 0 && day.level === 0));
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

test('artist eras rank period artists while retaining all-play denominators and empty months', () => {
  const values = [
    play('2026-01-01T10:00:00Z', 'a'), play('2026-01-02T10:00:00Z', 'a'), play('2026-01-03T10:00:00Z', 'b'),
    play('2026-02-01T10:00:00Z', 'b'), play('2026-02-02T10:00:00Z', 'b'), play('2026-02-03T10:00:00Z', 'b'), play('2026-02-04T10:00:00Z', 'a'),
  ];
  const { eras, total } = buildListeningStory([...values, values[0]], { from: '2026-01-01', to: '2026-03-31' });
  assert.deepEqual(eras.artists.map(a => a.id), ['two', 'one']);
  assert.deepEqual(eras.months.map(m => m.plays), [3, 4, 0]);
  assert.equal(eras.months[0].counts.one / eras.months[0].plays, 2 / 3);
  assert.equal(eras.months[1].counts.two / eras.months[1].plays, 3 / 4);
  assert.deepEqual(eras.months[2].counts, {});
  assert.equal(eras.months.reduce((sum, m) => sum + m.plays, 0), total);
});

test('artist eras clip selected months and determine leaders only inside the selected dates', () => {
  const values = [play('2026-01-02T10:00:00Z', 'a'), play('2026-01-03T10:00:00Z', 'a'), play('2026-01-20T10:00:00Z', 'b')];
  const { eras } = buildListeningStory(values, { from: '2026-01-15', to: '2026-02-05' });
  assert.deepEqual(eras.artists.map(a => a.id), ['two']);
  assert.deepEqual(eras.months.map(m => [m.from, m.to, m.partial, m.plays]), [['2026-01-15', '2026-01-31', true, 1], ['2026-02-01', '2026-02-05', true, 0]]);
});

test('tied era leaders are stable across source order and empty windows have no artists', () => {
  const values = [play('2026-01-02T10:00:00Z', 'b'), play('2026-01-03T10:00:00Z', 'a')];
  const range = { from: '2026-01-01', to: '2026-01-31' };
  assert.deepEqual(buildListeningStory(values, range).eras.artists.map(a => a.id), ['one', 'two']);
  assert.deepEqual(buildListeningStory([...values].reverse(), range).eras.artists.map(a => a.id), ['one', 'two']);
  assert.deepEqual(buildListeningStory([], range).eras.artists, []);
});

test('artist eras rank by period totals and keep every monthly count', () => {
  const values = [];
  for (const [month, ranking] of [['01', [['a', 6], ['b', 5], ['c', 4], ['d', 3], ['e', 2], ['f', 1]]], ['02', [['f', 6], ['g', 5], ['a', 1]]]]) {
    let minute = 0;
    for (const [artist, count] of ranking) for (let i = 0; i < count; i++) {
      const event = play(`2026-${month}-01T10:${String(minute++).padStart(2, '0')}:00Z`, artist);
      values.push({ ...event, artistId: artist, artistName: artist.toUpperCase() });
    }
  }
  const { eras } = buildListeningStory(values, { from: '2026-01-01', to: '2026-02-28' });
  assert.deepEqual(eras.artists.map(a => a.id), ['a', 'f', 'b', 'g', 'c', 'd', 'e']);
  assert.equal(eras.months[0].plays, 21);
  assert.equal(eras.months[0].counts.f, 1); // Monthly counts remain visible even when the artist was less popular.
  assert.equal(eras.months[1].plays, 12);
  assert.equal(eras.artists.filter(a => a.id === 'a').length, 1);
});

test('artist eras use stable ties at the tenth-place boundary', () => {
  const values = 'mlkjihgfedcba'.split('').map((artist, minute) => ({
    ...play(`2026-01-01T10:${String(minute).padStart(2, '0')}:00Z`, artist), artistId: artist, artistName: artist.toUpperCase(),
  }));
  const range = { from: '2026-01-01', to: '2026-01-31' };
  assert.deepEqual(buildListeningStory(values, range).eras.artists.map(a => a.id), 'abcdefghij'.split(''));
  assert.deepEqual(buildListeningStory([...values].reverse(), range).eras.artists.map(a => a.id), 'abcdefghij'.split(''));
});

test('artist eras cap the period ranking at ten even when other artists lead individual months', () => {
  const values = 'abcdefghijk'.split('').flatMap((artist, index) => [0, 1].map(repeat => ({
    ...play(`2026-01-01T10:${String(index * 2 + repeat).padStart(2, '0')}:00Z`, artist), artistId: artist, artistName: artist.toUpperCase(),
  })));
  values.push({ ...play('2026-02-01T10:00:00Z', 'z'), artistId: 'z', artistName: 'Z' });
  const { eras } = buildListeningStory(values, { from: '2026-01-01', to: '2026-02-28' });
  assert.deepEqual(eras.artists.map(a => a.id), 'abcdefghij'.split(''));
  assert.equal(eras.months[0].plays, 22); // Includes the artist outside the displayed top ten.
  assert.equal(eras.months[1].plays, 1);
  assert.equal(eras.months[1].counts.z, 1);
  assert.deepEqual(buildListeningStory(values, { from: '2026-02-01', to: '2026-02-28' }).eras.artists.map(a => a.id), ['z']);
});
