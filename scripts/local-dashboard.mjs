import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { withPreferredArtwork } from './spotify-artwork.mjs';
import { importListeningHistory } from './import-listening.mjs';
import { uniquePlaysByTimestamp } from '../src/listening-story.js';

export function loadDashboard(file) {
  const value = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(value.plays) || !value.tracks || !value.artists || !value.albums) throw new Error('Expected a listening snapshot.');
  const plays = uniquePlaysByTimestamp(value.plays);
  return withPreferredArtwork({ ...value, plays, deduplication: { strategy: 'timestamp', sourceRows: value.plays.length, removed: value.plays.length - plays.length } });
}

export function localDashboard(file, options = {}) {
  function configure(server) {
    const controller = new AbortController();
    const refresh = options.refresh || (() => importListeningHistory({ projectRoot: dirname(dirname(file)), signal: controller.signal }));
    let pending = null;
    function refreshOnce() {
      // Concurrent page loads share an import. Later page loads always read Sheets again.
      if (!pending) pending = Promise.resolve().then(refresh).finally(() => { pending = null; });
      return pending;
    }
    const middleware = async (req, res, next) => {
      if (new URL(req.url, 'http://localhost').pathname !== '/api/dashboard') return next();
      res.setHeader('Cache-Control', 'no-store');
      if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow', 'GET'); res.end(); return; }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      let refreshFailed = false;
      try { await refreshOnce(); }
      catch { refreshFailed = true; }
      try {
        const data = loadDashboard(file);
        res.end(JSON.stringify({ ...data, stale: Boolean(data.stale || refreshFailed) }));
      } catch {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: 'Listening history could not be loaded from Google Sheets and no saved copy is available. Try again.' }));
      }
    };
    server.middlewares.use(middleware);
    const stop = () => controller.abort();
    server.httpServer?.once('close', stop);
    server.watcher?.once('close', stop);
  }
  return { name: 'local-dashboard', configureServer: configure, configurePreviewServer: configure };
}
