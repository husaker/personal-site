import test from 'node:test';
import assert from 'node:assert/strict';
import { enrich, moscowDay, rangeForPreset } from '../src/listening-data.js';

test('UTC+3 dates cross midnight and year boundaries consistently', () => {
  assert.equal(moscowDay('2025-12-31T21:00:00Z'), '2026-01-01');
  assert.equal(moscowDay('2026-01-01T00:00:00+03:00'), '2026-01-01');
  assert.deepEqual(rangeForPreset('year', [], '2026-10-31'), { from: '2026-01-01', to: '2026-10-31' });
  assert.deepEqual(rangeForPreset('30', [], '2026-03-01'), { from: '2026-01-31', to: '2026-03-01' });
  assert.deepEqual(rangeForPreset('all', [{ playedAt: '2025-12-31T21:00:00Z' }], '2026-10-31'), { from: '2026-01-01', to: '2026-10-31' });
});

test('enrichment preserves repeats, sorts events and handles missing metadata', () => {
  const payload = { plays: [{ trackId: 'missing', playedAt: '2026-01-01T20:00:00Z' }, { trackId: 'a', playedAt: '2026-01-01T21:00:00Z' }, { trackId: 'a', playedAt: '2026-01-01T21:03:00Z' }], tracks: { a: { durationMs: 180000, albumId: 'album', primaryArtistId: 'artist' } }, albums: { album: { name: 'Album', coverUrl: 'album.jpg' } }, artists: { artist: { primaryGenre: 'rock' } } };
  const before = structuredClone(payload);
  const result = enrich(payload);
  assert.equal(result.length, 3);
  assert.equal(result[0].minutes, 3);
  assert.equal(result[0].coverUrl, 'album.jpg');
  assert.equal(result[0].day, '2026-01-02');
  assert.equal(result[0].genre, 'rock');
  assert.equal(result[2].minutes, 0);
  assert.equal(result[2].albumName, 'Unknown album');
  assert.deepEqual(payload, before);
});
