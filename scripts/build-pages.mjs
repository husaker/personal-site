import { mkdir, writeFile } from 'node:fs/promises';
import { loadDashboard } from './local-dashboard.mjs';
import { moscowDay } from '../src/listening-data.js';

const source = loadDashboard(new URL('../data/dashboard.json', import.meta.url));
const plays = source.plays.map(play => ({
  playedAt: play.playedAt,
  trackId: play.trackId,
  trackName: play.trackName,
  artistName: play.artistName,
  trackUrl: 'https://open.spotify.com/track/' + encodeURIComponent(play.trackId),
}));
if (!plays.length) throw new Error('No listening events in the log.');

let first = Infinity;
let last = -Infinity;
for (const { playedAt } of plays) {
  const timestamp = Date.parse(playedAt);
  first = Math.min(first, timestamp);
  last = Math.max(last, timestamp);
}
const period = { from: moscowDay(new Date(first)), to: moscowDay(new Date(last)) };

function select(collection, ids) {
  return Object.fromEntries([...new Set(ids)].filter(id => id && Object.hasOwn(collection, id))
    .map(id => [id, collection[id]]));
}

const tracks = select(source.tracks, plays.map(play => play.trackId));
const albums = select(source.albums, Object.values(tracks).map(track => track.albumId));
const artists = select(source.artists, Object.values(tracks).map(track => track.primaryArtistId));
const snapshot = { period, generatedAt: source.generatedAt, plays, tracks, albums, artists };
const out = new URL('../dist/data/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL('listening.json', out), JSON.stringify(snapshot));
console.log(JSON.stringify({
  period, plays: plays.length, tracks: Object.keys(tracks).length,
  albums: Object.keys(albums).length,
  playsWithCovers: plays.filter(({ trackId }) => {
    const track = tracks[trackId];
    return track?.coverUrl || albums[track?.albumId]?.coverUrl;
  }).length,
}, null, 2));
