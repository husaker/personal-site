import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSnapshot, parsePlayedAt } from '../scripts/listening-snapshot.mjs';

function tables() {
  return {
    log: [['Date', 'Track', 'Artist', 'Spotify ID', 'URL'], ['October 24, 2026 at 12:05AM', 'Track', 'Artist', 'id1', '']],
    tracks: [['track_id', 'track_name', 'duration_ms', 'album_id', 'album_cover_url', 'primary_artist_id', 'fetched_at'], ['id1', 'Track', '180000', 'album1', 'https://i.scdn.co/image/album1', 'artist1', '2026-10-24']],
    artists: [['artist_id', 'artist_name', 'artist_cover_url', 'genres', 'primary_genre'], ['artist1', 'Artist', 'https://i.scdn.co/image/artist1', 'rock; indie', 'rock']],
    albums: [['album_id', 'album_name', 'album_cover_url', 'release_date'], ['album1', 'Album', 'https://i.scdn.co/image/album1', '2020-01-01']],
  };
}

test('legacy noon/midnight timestamps use UTC+3 regardless of machine timezone', () => {
  assert.equal(parsePlayedAt('October 24, 2026 at 12:05AM'), '2026-10-23T21:05:00.000Z');
  assert.equal(parsePlayedAt('october 24, 2026 at 12:05PM'), '2026-10-24T09:05:00.000Z');
  assert.equal(parsePlayedAt('2026-10-24T01:30:00+03:00'), '2026-10-23T22:30:00.000Z');
  assert.equal(parsePlayedAt('2026-10-24T01:30:00Z'), '2026-10-24T01:30:00.000Z');
});

test('malformed legacy dates are rejected instead of normalizing into another date', () => {
  for (const value of ['', 'February 30, 2026 at 11:30AM', 'October 24, 2026 at 13:05PM', 'October 24, 2026 at 0:05AM', 'October 24, 2026 at 8:65AM', 'not a date', '2026-10-24T01:30:00']) assert.equal(parsePlayedAt(value), null);
});

test('snapshot preserves cached album/artist artwork and only exports permitted state', () => {
  const input = tables();
  input.tracks[0].push('private_column'); input.tracks[1].push('private-track-value');
  const value = makeSnapshot(input, { last_sync_at: '2026-10-24T13:00:00Z', refresh_token_enc_v2: 'private-token', telegram_chat_id: 'private-chat', reauth_required: 'true' }, '2026-10-24T14:00:00Z');
  assert.equal(value.plays.length, 1);
  assert.equal(value.tracks.id1.coverUrl, 'https://i.scdn.co/image/album1');
  assert.equal(value.artists.artist1.coverUrl, 'https://i.scdn.co/image/artist1');
  assert.deepEqual(value.artists.artist1.genres, ['rock', 'indie']);
  assert.equal(value.albums.album1.name, 'Album');
  assert.equal(value.lastSyncAt, '2026-10-24T13:00:00.000Z');
  assert.equal(value.reauthorizationRequired, true);
  assert.equal(JSON.stringify(value).includes('private-'), false);
  assert.equal(value.localSnapshot.importedAt, '2026-10-24T14:00:00Z');
});

test('invalid rows are counted and unsupported durations do not fabricate listening time', () => {
  const input = tables();
  input.log.push(['bad date', 'Track', 'Artist', 'id2', ''], ['October 24, 2026 at 1:00PM', 'Track', 'Artist', '', ''], []);
  input.tracks[1][2] = 'not a number';
  const value = makeSnapshot(input);
  assert.equal(value.localSnapshot.rowsRead, 3);
  assert.equal(value.localSnapshot.invalidRows, 2);
  assert.equal(value.plays.length, 1);
  assert.equal(value.tracks.id1.durationMs, 0);
});

test('a schema mismatch fails instead of importing the wrong columns', () => {
  const input = tables(); input.log[0][0] = 'Unexpected';
  assert.throws(() => makeSnapshot(input), /column headers/);
});
