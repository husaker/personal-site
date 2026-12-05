// Listening metadata and date helpers. All dashboard dates use UTC+3.
const DAY_MS = 86_400_000;

export function moscowDay(input) {
  const date = input instanceof Date ? input : new Date(input);
  return new Date(date.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function todayMoscow() { return moscowDay(new Date()); }

function shiftDay(day, amount) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY_MS).toISOString().slice(0, 10);
}

export function rangeForPreset(preset, plays, current = todayMoscow()) {
  if (preset === 'all') {
    const timestamps = plays.map(play => Date.parse(play.playedAt)).filter(Number.isFinite);
    return { from: timestamps.length ? moscowDay(new Date(Math.min(...timestamps))) : current, to: current };
  }
  if (preset === 'year') return { from: `${current.slice(0, 4)}-01-01`, to: current };
  const days = preset === '7' ? 7 : preset === '30' ? 30 : preset === '90' ? 90 : 365;
  return { from: shiftDay(current, -(days - 1)), to: current };
}

export function wrappedSeasons(plays, current = todayMoscow()) {
  const lastDayByYear = new Map();
  for (const { day } of plays) {
    const year = Number(day.slice(0, 4)) + Number(day.slice(5, 7) === '12');
    if (!lastDayByYear.has(year) || day > lastDayByYear.get(year)) {
      lastDayByYear.set(year, day);
    }
  }
  return [...lastDayByYear.keys()].sort((a, b) => b - a).map(year => {
    const end = `${year}-11-30`;
    return {
      year,
      from: `${year - 1}-12-01`,
      to: current <= end ? lastDayByYear.get(year) : end,
    };
  });
}

export function enrich(payload) {
  return payload.plays.map(play => {
    const track = payload.tracks[play.trackId];
    const artist = track ? payload.artists[track.primaryArtistId] : undefined;
    const album = track ? payload.albums[track.albumId] : undefined;
    return {
      ...play,
      day: moscowDay(play.playedAt),
      minutes: (track?.durationMs ?? 0) / 60_000,
      coverUrl: track?.coverUrl || album?.coverUrl || '',
      albumId: track?.albumId ?? '',
      releaseYear: /^\d{4}(?:-|$)/.test(album?.releaseDate || '') ? Number(album.releaseDate.slice(0, 4)) : null,
      albumName: album?.name ?? 'Unknown album',
      artistId: track?.primaryArtistId ?? '',
      artistCoverUrl: artist?.coverUrl ?? '',
      genre: artist?.primaryGenre ?? '',
    };
  }).sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
}
