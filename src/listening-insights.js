import { daysBetween, uniquePlaysByTimestamp } from './listening-story.js';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekday = day => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;

export function weekdayMinutes({ range, dayCount, selected }) {
  const first = weekday(range.from);
  const totals = Array(7).fill(0);
  for (const play of selected) totals[weekday(play.day)] += play.minutes;
  return weekdays.map((day, i) => {
    const days = Math.floor(dayCount / 7) + Number((i - first + 7) % 7 < dayCount % 7);
    return { day, days, minutes: days ? totals[i] / days : null };
  });
}

function quantile(sorted, fraction) {
  const index = (sorted.length - 1) * fraction;
  const lo = Math.floor(index);
  return sorted[lo] + (sorted[Math.ceil(index)] - sorted[lo]) * (index - lo);
}

const replayWindow = 120;

export function replayCurve(plays, range) {
  if (!plays.length) return null;
  // Use the full log to find true first logged plays, even in a filtered view.
  const firstDay = plays.at(-1).day, lastDay = plays[0].day;
  const from = range?.from ?? firstDay;
  const to = range?.to < lastDay ? range.to : lastDay;
  if (daysBetween(from, to) <= replayWindow) return null;
  const tracks = new Map();
  for (const play of uniquePlaysByTimestamp(plays)) {
    if (!tracks.has(play.trackId)) tracks.set(play.trackId, []);
    tracks.get(play.trackId).push(play.day);
  }
  const curves = [];
  for (const days of tracks.values()) {
    const first = days.at(-1);
    if (first < from || daysBetween(firstDay, first) - 1 < 28 || daysBetween(first, to) - 1 < replayWindow) continue;
    const counts = Array(replayWindow + 1).fill(0);
    for (const day of days) {
      const offset = daysBetween(first, day) - 1;
      if (offset <= replayWindow) counts[offset]++;
    }
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (total < 8) continue;
    let cumulative = 0;
    curves.push(counts.map(count => (cumulative += count) / total));
  }
  if (!curves.length) return null;
  const points = curves[0].map((_, day) => {
    const shares = curves.map(curve => curve[day]).sort((a, b) => a - b);
    return { day, low: quantile(shares, .25), median: quantile(shares, .5), high: quantile(shares, .75) };
  });
  return { points, halfDay: points.find(point => point.median >= .5).day, trackCount: curves.length };
}

export function releases(selected) {
  const counts = new Map(), tracks = new Map(), durations = new Map();
  for (const play of selected) {
    const year = Number(play.releaseYear);
    if (!Number.isInteger(year) || year < 1800 || year > 9999) continue;
    counts.set(year, (counts.get(year) || 0) + 1);
    if (play.minutes > 0) {
      const track = tracks.get(play.trackId) || { id: play.trackId, name: play.trackName, artist: play.artistName, year, minutes: play.minutes, plays: 0 };
      track.plays++;
      tracks.set(play.trackId, track);
    }
  }
  for (const track of tracks.values()) {
    const decade = Math.floor(track.year / 10) * 10;
    if (!durations.has(decade)) durations.set(decade, []);
    durations.get(decade).push(track.minutes);
  }
  const decades = [...durations].sort(([a], [b]) => a - b)
    .filter(([, values]) => values.length >= 8)
    .map(([year, values]) => ({ year, minutes: quantile(values.sort((a, b) => a - b), .5), tracks: values.length }));
  return { counts, tracks: [...tracks.values()], decades };
}
