// Aggregations for the narrative dashboard. Input is enriched by the shared Spotify core.
const DAY_MS = 86_400_000;
export const SERIES_COLORS = ['#5ada3f', '#839cfa', '#f08b68', '#d9cba9', '#b5a0e5'];
const partNames = ['night', 'morning', 'afternoon', 'evening'];
const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function shift(day, count) { return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10); }
export function validDay(day) { return /^\d{4}-\d{2}-\d{2}$/.test(day || '') && Number.isFinite(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day; }
export function daysBetween(from, to) { return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1; }
function bucketStart(day, grain) {
  if (grain === 'month') return day.slice(0, 7) + '-01';
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return shift(day, -weekday);
}
function bucketEnd(start, grain) {
  if (grain !== 'month') return shift(start, 6);
  const date = new Date(`${start}T00:00:00Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
}
function nextBucket(start, grain) {
  if (grain !== 'month') return shift(start, 7);
  const date = new Date(`${start}T00:00:00Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
}
function groups(plays, keyFor, itemFor) {
  const map = new Map();
  for (const play of plays) {
    const key = keyFor(play);
    if (!key) continue;
    const item = map.get(key) || { id: key, ...itemFor(play), plays: 0, minutes: 0, latest: '' };
    item.plays += 1;
    item.minutes += play.minutes;
    if (!item.latest || Date.parse(play.playedAt) > Date.parse(item.latest)) item.latest = play.playedAt;
    map.set(key, item);
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes || b.plays - a.plays || a.name.localeCompare(b.name));
}
export function uniquePlaysByTimestamp(input) {
  const seen = new Set();
  return input.filter(play => {
    const timestamp = Date.parse(play?.playedAt);
    if (!play?.trackId || !Number.isFinite(timestamp)) return true;
    if (seen.has(timestamp)) return false;
    seen.add(timestamp);
    return true;
  });
}
function longestRepeatStreak(selected, all, byMinutes = false) {
  let current = [], best = [], tieCount = 0;
  let currentMinutes = 0, bestMinutes = 0;
  function consider() {
    if (current.length < 2) return;
    const score = byMinutes ? currentMinutes : current.length;
    const bestScore = byMinutes ? bestMinutes : best.length;
    // Compare estimated durations at millisecond precision.
    const difference = byMinutes ? Math.round((score - bestScore) * 60_000) : score - bestScore;
    if (difference > 0) { best = current; bestMinutes = currentMinutes; tieCount = 1; }
    else if (difference === 0 && best.length) tieCount++;
  }
  for (const play of selected) {
    if (current.length && current[0].trackId !== play.trackId) {
      consider();
      current = [];
      currentMinutes = 0;
    }
    current.push(play);
    currentMinutes += play.minutes;
  }
  consider();
  if (!best.length) return null;
  const first = best[0], last = best.at(-1);
  const start = all.findIndex(play => play.recordKey === first.recordKey);
  const timestampGroups = new Map();
  for (const play of best) {
    const group = timestampGroups.get(play.timestamp) || { playedAt: play.playedAt, entries: 0 };
    group.entries++;
    timestampGroups.set(play.timestamp, group);
  }
  return {
    trackId: first.trackId, name: first.trackName || 'Unknown track', artistName: first.artistName,
    coverUrl: best.find(play => play.coverUrl)?.coverUrl || '', plays: best.length, minutes: bestMinutes,
    firstPlayedAt: first.playedAt, lastPlayedAt: last.playedAt, firstDay: first.day, lastDay: last.day,
    distinctTimestamps: timestampGroups.size, timestamps: [...timestampGroups.values()], tieCount,
    clippedStart: all[start - 1]?.trackId === first.trackId,
    clippedEnd: all[start + best.length]?.trackId === first.trackId,
  };
}
function albumRunKeys(plays) {
  const keys = new Set();
  const maxGap = 30 * 60_000;
  let start = 0;
  let hasDifferentTrack = false;
  for (let i = 1; i <= plays.length; i++) {
    const next = plays[i], previous = plays[i - 1];
    if (next && previous.albumId && next.albumId === previous.albumId && next.timestamp - previous.timestamp <= maxGap) {
      hasDifferentTrack ||= next.trackId !== plays[start].trackId;
      continue;
    }
    if (hasDifferentTrack) {
      for (let j = start; j < i; j++) keys.add(plays[j].recordKey);
    }
    start = i;
    hasDifferentTrack = false;
  }
  return keys;
}
export function buildListeningStory(input, range, grain = 'week') {
  if (!validDay(range.from) || !validDay(range.to) || range.from > range.to) throw new Error('Choose a valid date range.');
  // One timestamp is one play; keep the first source row when timestamps coincide.
  const all = [];
  for (const raw of uniquePlaysByTimestamp(input)) {
    const timestamp = Date.parse(raw.playedAt);
    if (!Number.isFinite(timestamp) || !raw.trackId || !validDay(raw.day)) continue;
    const key = `timestamp:${timestamp}`;
    all.push({ ...raw, recordKey: key, timestamp, minutes: Number.isFinite(raw.minutes) && raw.minutes > 0 ? raw.minutes : 0, artistName: raw.artistName || 'Unknown artist' });
  }
  all.sort((a, b) => a.timestamp - b.timestamp);
  const firstSeen = new Map();
  for (const play of all) if (!firstSeen.has(play.trackId)) firstSeen.set(play.trackId, play.recordKey);
  const albumRuns = albumRunKeys(all);
  const selected = all.filter(play => play.day >= range.from && play.day <= range.to);
  const artists = groups(selected, p => p.artistId || p.artistName, p => ({ name: p.artistName, coverUrl: p.artistCoverUrl || '' }));
  const tracks = groups(selected, p => p.trackId, p => ({ name: p.trackName || 'Unknown track', artistName: p.artistName, artistId: p.artistId || p.artistName, albumId: p.albumId || '', albumName: p.albumName || 'Unknown album', coverUrl: p.coverUrl || '', trackUrl: p.trackUrl || '' }));
  const albums = groups(selected, p => p.albumId, p => ({ name: p.albumName || 'Unknown album', artistName: p.artistName, artistId: p.artistId || p.artistName, coverUrl: p.coverUrl || '' }));
  const genres = groups(selected, p => p.genre, p => ({ name: p.genre }));
  const firstPlays = selected.filter(p => firstSeen.get(p.trackId) === p.recordKey).length;
  const replayPlays = selected.length - firstPlays;
  const dates = new Map();
  for (const play of selected) {
    if (!dates.has(play.day)) dates.set(play.day, []);
    dates.get(play.day).push(play);
  }
  const dayCount = daysBetween(range.from, range.to);
  // Keep a calendar bounded for multi-year logs; full totals and trends retain the entire range.
  const calendarStart = dayCount > 366 ? shift(range.to, -365) : range.from;
  const calendar = Array.from({ length: Math.min(dayCount, 366) }, (_, i) => {
    const day = shift(calendarStart, i);
    const entries = dates.get(day) || [];
    const topTrack = groups(entries, play => play.trackId, play => ({
      name: play.trackName || 'Unknown track', coverUrl: play.coverUrl || '',
    }))[0];
    return { day, plays: entries.length, minutes: entries.reduce((sum, play) => sum + play.minutes, 0), topTrack: topTrack ? { name: topTrack.name, coverUrl: topTrack.coverUrl } : null };
  });
  const fingerprint = Array.from({ length: 7 }, () => Array(24).fill(0));
  const dayParts = partNames.map(name => ({ name, plays: 0 }));
  for (const play of selected) {
    const date = new Date(play.timestamp + 3 * 3_600_000);
    const weekday = (date.getUTCDay() + 6) % 7;
    const hour = date.getUTCHours();
    fingerprint[weekday][hour] += 1;
    dayParts[Math.floor(hour / 6)].plays += 1;
  }
  const peakPart = [...dayParts].sort((a, b) => b.plays - a.plays)[0];
  const weekdays = fingerprint.map((hours, i) => ({ name: weekdayNames[i], plays: hours.reduce((a, b) => a + b, 0) }));
  const peakWeekday = [...weekdays].sort((a, b) => b.plays - a.plays)[0];
  const eraArtists = artists.slice(0, 7);
  const eraTracks = tracks.slice(0, 10);
  const leaderIds = new Set(eraArtists.map(artist => artist.id));
  const tracksByWeek = new Set(eraTracks.map(track => track.id));
  const bucketMap = new Map();
  for (let day = bucketStart(range.from, grain); day <= range.to; day = nextBucket(day, grain)) {
    const end = bucketEnd(day, grain);
    bucketMap.set(day, { key: day, from: day < range.from ? range.from : day, to: end > range.to ? range.to : end, partial: day < range.from || end > range.to, plays: 0, firstPlays: 0, replayPlays: 0, albumPlays: 0, artistMinutes: Object.create(null), trackMinutes: Object.create(null), minutes: 0, firstMinutes: 0, albumMinutes: 0 });
  }
  for (const play of selected) {
    const item = bucketMap.get(bucketStart(play.day, grain));
    item.plays += 1;
    if (albumRuns.has(play.recordKey)) {
      item.albumPlays++;
      item.albumMinutes += play.minutes;
    }
    item.minutes += play.minutes;
    const id = play.artistId || play.artistName;
    const group = leaderIds.has(id) ? id : '__other__';
    item.artistMinutes[group] = (item.artistMinutes[group] || 0) + play.minutes;
    if (tracksByWeek.has(play.trackId)) {
      item.trackMinutes[play.trackId] = (item.trackMinutes[play.trackId] || 0) + play.minutes;
    }
    if (firstSeen.get(play.trackId) === play.recordKey) {
      item.firstPlays += 1;
      item.firstMinutes += play.minutes;
    }
    else item.replayPlays += 1;
  }
  const buckets = [...bucketMap.values()];
  const albumPlays = buckets.reduce((sum, bucket) => sum + bucket.albumPlays, 0);
  const albumMinutes = buckets.reduce((sum, bucket) => sum + bucket.albumMinutes, 0);
  const minutes = selected.reduce((sum, play) => sum + play.minutes, 0);
  const top = artists[0] || null;
  return {
    range, grain, selected, artists, tracks, albums, genres, buckets, calendar, fingerprint, weekdays,
    eraArtists, eraTracks,
    total: selected.length, minutes, hours: minutes / 60, activeDays: dates.size, dayCount,
    albumPlays, albumMinutes, firstPlays, replayPlays, replayShare: selected.length ? replayPlays / selected.length : 0,
    top, topShare: top ? top.plays / selected.length : 0,
    topFiveShare: selected.length ? artists.slice(0, 5).reduce((sum, a) => sum + a.plays, 0) / selected.length : 0,
    taggedPlays: genres.reduce((sum, genre) => sum + genre.plays, 0),
    durationKnown: selected.filter(p => p.minutes > 0).length,
    peakPart: peakPart?.plays ? peakPart : null, peakWeekday: peakWeekday?.plays ? peakWeekday : null,
    firstDay: all[0]?.day || null, lastDay: all.at(-1)?.day || null,
    longestStreak: longestRepeatStreak(selected, all),
    longestStreakByMinutes: longestRepeatStreak(selected, all, true),
    busiestBucket: buckets.reduce((best, item) => !best || item.plays > best.plays ? item : best, null),
  };
}
