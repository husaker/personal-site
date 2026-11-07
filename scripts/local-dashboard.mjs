import { readFileSync } from 'node:fs';
import { withPreferredArtwork } from './spotify-artwork.mjs';
import { uniquePlaysByTimestamp } from '../src/listening-story.js';

export function loadDashboard(file) {
  const value = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(value.plays) || !value.tracks || !value.artists || !value.albums) throw new Error('Expected a listening snapshot.');
  const plays = uniquePlaysByTimestamp(value.plays);
  return withPreferredArtwork({ ...value, plays, deduplication: { strategy: 'timestamp', sourceRows: value.plays.length, removed: value.plays.length - plays.length } });
}

export function localDashboard(file) {
  const middleware = (req, res, next) => {
    if (new URL(req.url, 'http://localhost').pathname !== '/api/dashboard') return next();
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow', 'GET'); res.end(); return; }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try { res.end(JSON.stringify(loadDashboard(file))); }
    catch (error) {
      res.statusCode = error.code === 'ENOENT' ? 503 : 500;
      res.end(JSON.stringify({ error: error.code === 'ENOENT' ? 'No local listening snapshot. Run npm run data:refresh, then retry.' : 'Check data/dashboard.json. Expected a listening snapshot.' }));
    }
  };
  return { name: 'local-dashboard', configureServer(server) { server.middlewares.use(middleware); }, configurePreviewServer(server) { server.middlewares.use(middleware); } };
}
