// Convert only dashboard data. Credentials and application-state secrets never enter the snapshot.
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export function parsePlayedAt(value) {
  const text = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const time = Date.parse(text);
    return Number.isFinite(time) ? new Date(time).toISOString() : null;
  }
  const match = text.match(/^(\w+)\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})(AM|PM)$/i);
  if (!match) return null;
  const month = months.indexOf(match[1].toLowerCase());
  const day = Number(match[2]), year = Number(match[3]), hour = Number(match[4]), minute = Number(match[5]);
  if (month < 0 || hour < 1 || hour > 12 || minute > 59 || day < 1) return null;
  const local = new Date(Date.UTC(year, month, day, hour % 12 + (match[6].toUpperCase() === 'PM' ? 12 : 0), minute));
  if (local.getUTCFullYear() !== year || local.getUTCMonth() !== month || local.getUTCDate() !== day) return null;
  return new Date(local.getTime() - 3 * 3600000).toISOString();
}

function records(rows, required) {
  const headers = rows[0] || [];
  if (required.some(name => !headers.includes(name))) throw new Error('Unexpected Google Sheet column headers. The current snapshot was kept.');
  return rows.slice(1).filter(row => row.some(value => String(value).trim())).map(row => Object.fromEntries(headers.map((name, index) => [name, row[index] || ''])));
}

export function makeSnapshot(tables, status = {}, importedAt = new Date().toISOString()) {
  const logs = records(tables.log, ['Date', 'Track', 'Artist', 'Spotify ID', 'URL']);
  let invalidRows = 0;
  const plays = logs.flatMap(row => {
    const playedAt = parsePlayedAt(row.Date);
    const trackId = row['Spotify ID'].trim();
    if (!playedAt || !trackId) { invalidRows++; return []; }
    return [{ playedAt, trackId, trackName: row.Track, artistName: row.Artist, trackUrl: /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}(?:[?#].*)?$/.test(row.URL) ? row.URL : `https://open.spotify.com/track/${encodeURIComponent(trackId)}` }];
  });
  const tracks = {}, artists = {}, albums = {};
  for (const row of records(tables.tracks, ['track_id', 'track_name', 'duration_ms', 'album_id', 'album_cover_url', 'primary_artist_id'])) {
    if (!row.track_id) continue;
    const duration = Number(row.duration_ms);
    tracks[row.track_id] = { id: row.track_id, name: row.track_name, durationMs: Number.isFinite(duration) && duration > 0 ? duration : 0, albumId: row.album_id, coverUrl: row.album_cover_url, primaryArtistId: row.primary_artist_id };
  }
  for (const row of records(tables.artists, ['artist_id', 'artist_name', 'artist_cover_url', 'genres', 'primary_genre'])) {
    if (!row.artist_id) continue;
    artists[row.artist_id] = { id: row.artist_id, name: row.artist_name, coverUrl: row.artist_cover_url, genres: row.genres.split(';').map(value => value.trim()).filter(Boolean), primaryGenre: row.primary_genre };
  }
  for (const row of records(tables.albums, ['album_id', 'album_name', 'album_cover_url', 'release_date'])) {
    if (!row.album_id) continue;
    albums[row.album_id] = { id: row.album_id, name: row.album_name, coverUrl: row.album_cover_url, releaseDate: row.release_date };
  }
  return { configured: true, generatedAt: importedAt, timezone: 'Europe/Moscow', stale: false,
    lastSyncAt: Number.isFinite(Date.parse(status.last_sync_at)) ? new Date(status.last_sync_at).toISOString() : null,
    reauthorizationRequired: status.reauth_required === 'true', plays, tracks, artists, albums,
    localSnapshot: { source: 'google-sheets', importedAt, rowsRead: logs.length, invalidRows },
  };
}
