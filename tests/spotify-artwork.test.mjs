import test from 'node:test';
import assert from 'node:assert/strict';
import { preferredArtwork, withPreferredArtwork } from '../scripts/spotify-artwork.mjs';

test('Spotify images keep their exact image ID on the alternative official CDN', () => {
  assert.equal(preferredArtwork('https://i.scdn.co/image/ab67616d0000b273abc123'), 'https://image-cdn-fa.spotifycdn.com/image/ab67616d0000b273abc123');
  for (const value of ['/artwork/weird.jpg', '', 'https://another.example/image/abc', 'https://i.scdn.co.example/image/abc']) assert.equal(preferredArtwork(value), value);
});

test('serving artwork never mutates the imported snapshot or changes listening records', () => {
  const original = { plays: [{ trackId: 'one' }], tracks: { one: { coverUrl: 'https://i.scdn.co/image/abc', name: 'Track' } }, artists: {}, albums: {} };
  const output = withPreferredArtwork(original);
  assert.equal(original.tracks.one.coverUrl, 'https://i.scdn.co/image/abc');
  assert.equal(output.tracks.one.coverUrl, 'https://image-cdn-fa.spotifycdn.com/image/abc');
  assert.equal(output.plays, original.plays);
  assert.equal(output.tracks.one.name, 'Track');
});
