import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { enrich, moscowDay, rangeForPreset, todayMoscow, wrappedSeasons } from './listening-data.js';
import { buildListeningStory, SERIES_COLORS, validDay } from './listening-story.js';
import './listening-story.css';
import ListeningDynamics from './ListeningDynamics.jsx';
import { ArtistWaves, ReleaseCharts, ReplayCurve, WeekdayMinutes } from './ListeningInsights.jsx';
import { releases, replayCurve, weekdayMinutes } from './listening-insights.js';
import AlbumTooltip from './AlbumTooltip.jsx';
import ActivityCalendar from './ActivityCalendar.jsx';
import { projects } from './content.js';

const dashboardTitle = projects.find(project => project.id === 'spotify').title;

const fmt = value => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(value);
const pct = value => `${Math.round(value * 100)}%`;
const shortDay = day => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
const longDay = day => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
const timeLabel = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' }).format(new Date(value));
const clockLabel = value => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' }).format(new Date(value));
const spanLabel = range => `${range.from.slice(0, 4) === range.to.slice(0, 4) ? shortDay(range.from) : longDay(range.from)} — ${longDay(range.to)}`;
const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const partHours = ['00:00–06:00', '06:00–12:00', '12:00–18:00', '18:00–24:00'];

function Arrow({ down = false }) { return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={down ? 'M12 4v16m-6-6 6 6 6-6' : 'M5 12h14m-6-6 6 6-6 6'}/></svg>; }
function Artwork({ src, name, circle = false, index = 0, eager = false, alt = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return <span className={`ls-artwork ${circle ? 'round' : ''}`} style={{ '--art-color': SERIES_COLORS[index % SERIES_COLORS.length] }}>
    {src && !failed ? <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)}/> : <span className="ls-artwork-fallback" aria-label="Artwork unavailable"><i/><b>{name?.slice(0, 1).toUpperCase() || '?'}</b></span>}
  </span>;
}
function SectionTitle({ title, children }) {
  return <div className="ls-section-head"><h2>{title}</h2>{children}</div>;
}
function PeriodControls({ preset, setPreset, range, custom, setCustom, applyCustom, period, seasons }) {
  const today = period?.to || todayMoscow();
  const presets = period
    ? [['30', '30 days'], ['90', '90 days'], ['365', '1 year'], ['all', 'All time'], ['custom', 'Custom']]
    : [['30', '30 days'], ['90', '90 days'], ['365', '1 year'], ['year', 'Current Year'], ['all', 'All time'], ['custom', 'Custom']];
  const valid = validDay(custom.from) && validDay(custom.to) && custom.from <= custom.to && custom.to <= today && (!period || custom.from >= period.from);
  function periodButton(value, label) {
    return <button key={value} aria-pressed={preset === value} className={preset === value ? 'active' : ''} onClick={() => setPreset(value)}>{label}</button>;
  }
  return <div className="ls-period">
    <div className="ls-presets" role="group" aria-label="Listening period">{presets.map(([value, label]) => periodButton(value, label))}</div>
    <span className="ls-period-label" aria-live="polite">{spanLabel(range)}</span>
    {seasons.length > 0 && <div className="ls-wrapped-period">
      <span className="ls-period-label">Wrapped</span>
      <div className="ls-presets" role="group" aria-label="Wrapped year">
        {seasons.map(({ year }) => periodButton(`wrapped-${year}`, year))}
      </div>
    </div>}
    {preset === 'custom' && <form className="ls-custom-range" onSubmit={event => { event.preventDefault(); if (valid) applyCustom(); }}><label>From<input aria-label="Start date" type="date" value={custom.from} min={period?.from} max={custom.to || today} onChange={event => setCustom({ ...custom, from: event.target.value })} required/></label><label>To<input aria-label="End date" type="date" value={custom.to} min={custom.from} max={today} onChange={event => setCustom({ ...custom, to: event.target.value })} required/></label><button disabled={!valid} type="submit">Apply range <Arrow/></button></form>}
  </div>;
}
function BigPicture({ story, onArtist, onAlbum, onTrack }) {
  const [view, setView] = useState('artists');
  const tracksByArtist = useMemo(() => {
    const tracks = new Map();
    for (const play of story.selected) {
      const artist = play.artistId || play.artistName;
      if (!tracks.has(artist)) tracks.set(artist, new Set());
      tracks.get(artist).add(play.trackId);
    }
    return tracks;
  }, [story.selected]);
  const leaders = story[view].slice(0, 5);
  return <section className="ls-overview" id="listening-overview">
    <div className="ls-overview-copy"><h2><em>Leading</em> the mix.</h2><div className="ls-mix-switch" role="group" aria-label="Leading the mix view">{[['artists', 'Artists'], ['tracks', 'Tracks'], ['albums', 'Albums']].map(([value, label]) => <button key={value} className={view === value ? 'active' : ''} aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>)}</div></div>
    {leaders.length > 0 && <><ol className="ls-leaders" aria-label={`Top ${leaders.length} ${view}`}>{leaders.map((item, index) => {
      const fallbackAlbum = view === 'artists' && !item.coverUrl
        ? story.albums.find(album => album.artistId === item.id && album.coverUrl)
        : null;
      const artworkAlt = fallbackAlbum ? `${fallbackAlbum.name} album cover`
        : view === 'artists' ? `${item.name} artist photo` : `${item.name} artwork`;
      const open = view === 'artists' ? onArtist : view === 'albums' ? onAlbum : onTrack;
      const plays = `${fmt(item.plays)} ${item.plays === 1 ? 'play' : 'plays'}`;
      const minutes = item.minutes > 0 ? fmt(item.minutes) : null;
      const trackCount = view === 'artists' ? tracksByArtist.get(item.id)?.size : undefined;
      const uniqueTracks = trackCount ? `${fmt(trackCount)} unique ${trackCount === 1 ? 'track' : 'tracks'}` : null;
      return <li key={`${view}:${item.id}`}>
        <button className="ls-leader" onClick={() => open(item.id)}
          aria-label={`Explore ${item.name} ${view === 'tracks' ? 'plays' : 'tracks'}, ${plays}${minutes ? `, ${minutes} estimated minutes` : ''}${uniqueTracks ? `, ${uniqueTracks}` : ''}`}>
          <span className="ls-leader-sleeve">
            <Artwork src={item.coverUrl || fallbackAlbum?.coverUrl} name={item.name} alt={artworkAlt} index={index} eager/>
            <span className="ls-leader-open"><Arrow down/></span>
          </span>
          <strong title={item.name}>{item.name}</strong>
          {view !== 'artists' && <span className="ls-leader-byline" title={item.artistName}>{item.artistName}</span>}
          <span className="ls-leader-count">
            {plays}
            {minutes && <><br/><span title="Estimated from full track durations">{minutes} min</span></>}
            {uniqueTracks && <><br/>{uniqueTracks}</>}
          </span>
        </button>
      </li>;
    })}</ol></>}
    <div className="ls-stat-strip"><div><strong>{fmt(story.total)}</strong><span>Plays</span></div><div><strong>{fmt(story.artists.length)}</strong><span>Artists</span></div><div><strong>{fmt(story.tracks.length)}</strong><span>Tracks</span></div><div><strong>{story.durationKnown ? fmt(story.minutes) : '—'}</strong><span title="Estimated from full track durations">{story.durationKnown ? 'Listening minutes' : 'Duration unavailable'}</span></div></div></section>;
}
function RepeatRecord({ run, byMinutes = false }) {
  const label = byMinutes ? 'Longest by minutes' : 'Most consecutive plays';
  return <div className="ls-repeat-record" role="group" aria-label={label}>
    <p className="ls-repeat-label">{label}</p>
    {run ? <><div className="ls-repeat-body"><Artwork src={run.coverUrl} name={run.name} alt={`${run.name} artwork`}/><div className="ls-repeat-track"><h3>{run.name}</h3><p>{run.artistName}</p><span className="ls-repeat-dates">{longDay(run.firstDay)} · {clockLabel(run.firstPlayedAt)}{run.firstPlayedAt !== run.lastPlayedAt && <> — {run.firstDay !== run.lastDay && `${longDay(run.lastDay)} · `}{clockLabel(run.lastPlayedAt)}</>} <small>UTC+3</small></span></div><div className="ls-repeat-count"><strong>{fmt(byMinutes ? run.minutes : run.plays)}<small>{byMinutes ? 'min' : '×'}</small></strong><span>{byMinutes ? `est. · ${fmt(run.plays)} log entries in a row` : 'log entries in a row'}</span></div></div>
      {run.distinctTimestamps < run.plays && <div className="ls-repeat-caption"><p className="ls-repeat-precision">{fmt(run.distinctTimestamps)} distinct {run.distinctTimestamps === 1 ? 'timestamp' : 'timestamps'}</p></div>}
      <details className="ls-repeat-details"><summary>Timestamps</summary><ol>{run.timestamps.map(group => <li key={group.playedAt}><time dateTime={group.playedAt}>{timeLabel(group.playedAt)}</time><span>{fmt(group.entries)} {group.entries === 1 ? 'entry' : 'entries'}</span></li>)}</ol><p>Consecutive entries for the same track. Duplicate timestamps are removed; gaps alone do not break a streak. Entries are not confirmed full listens.{run.clippedStart || run.clippedEnd ? ' This streak continues outside the selected dates.' : ''}{run.tieCount > 1 ? ` ${fmt(run.tieCount)} streaks tie; showing the earliest.` : ''}</p></details>
    </> : <p className="ls-repeat-empty">No repeat streak with a known duration in this period.</p>}
  </div>;
}
function RepeatStreak({ story }) {
  return <section className="ls-repeat-run" id="listening-repeat-run" aria-labelledby="ls-repeat-heading">
    <div className="ls-repeat-heading"><div><h2 id="ls-repeat-heading">Stuck on repeat.</h2></div><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m16 2 4 4-4 4M4 11V9a3 3 0 0 1 3-3h13M8 22l-4-4 4-4m12-1v2a3 3 0 0 1-3 3H4"/></svg></div>
    {story.longestStreak ? <>
      <RepeatRecord run={story.longestStreak}/>
      <RepeatRecord run={story.longestStreakByMinutes} byMinutes/>
    </> : <p className="ls-repeat-empty">No consecutive repeats in this period.</p>}
  </section>;
}
function Sound({ story, onAlbum }) {
  const [preferredMetric, setMetric] = useState('minutes');
  const [tooltip, setTooltip] = useState(null);
  const tooltipId = useId();
  const metric = story.durationKnown ? preferredMetric : 'plays';
  useEffect(() => setTooltip(null), [metric, story.range.from, story.range.to]);
  function showTooltip(event, album) {
    const target = event.currentTarget;
    setTooltip(current => target.getBoundingClientRect().width < 140 ? current?.target === target ? current : { album, target } : null);
  }
  function hideTooltip(event) {
    const target = event.currentTarget;
    setTooltip(current => current?.target === target ? null : current);
  }
  function hoverTooltip(event, album) {
    if (!document.activeElement?.matches('.ls-cover-tile:focus-visible')) showTooltip(event, album);
  }
  const albums = story.albums.slice(0, 48);
  const max = Math.max(1, ...albums.map(album => album[metric]));
  return <section className="ls-chapter" id="listening-sound"><SectionTitle title="Albums"><div className="ls-chart-switch" role="group" aria-label="Cover size metric"><button aria-pressed={metric === 'plays'} className={metric === 'plays' ? 'active' : ''} onClick={() => setMetric('plays')}>By plays</button><button aria-pressed={metric === 'minutes'} className={metric === 'minutes' ? 'active' : ''} disabled={!story.durationKnown} onClick={() => setMetric('minutes')}>By duration, est.</button></div></SectionTitle>
      <div className="ls-cover-wall" aria-label={`Album covers grouped by ${metric === 'plays' ? 'recorded plays' : 'estimated catalog duration'}`}><div className="ls-cover-grid">{albums.map((album, index) => <button key={album.id} className="ls-cover-tile" onMouseEnter={event => hoverTooltip(event, album)} onMouseMove={event => { if (event.movementX || event.movementY) showTooltip(event, album); }} onMouseLeave={event => { if (!event.currentTarget.matches(':focus-visible')) hideTooltip(event); }} onFocus={event => showTooltip(event, album)} onBlur={hideTooltip} onKeyDown={event => { if (event.key === 'Escape') setTooltip(null); }} aria-describedby={tooltip?.album.id === album.id ? tooltipId : undefined} style={{ '--tile-span': Math.max(1, Math.min(4, Math.round(Math.sqrt(album[metric] / max) * 4))) }} onClick={() => { setTooltip(null); onAlbum(album.id); }} aria-label={`Explore ${album.name} by ${album.artistName}: ${fmt(album.plays)} plays, ${Math.round(album.minutes)} estimated minutes`}><Artwork src={album.coverUrl} name={album.name} alt={`${album.name} by ${album.artistName}`} index={index}/><span className="ls-cover-caption"><strong>{album.name}</strong><span>{album.artistName}</span><b>{fmt(album.plays)} plays · {Math.round(album.minutes)} est. min.</b></span><span className="ls-cover-open"><Arrow down/></span></button>)}</div></div>
      {tooltip && <AlbumTooltip id={tooltipId} album={tooltip.album} target={tooltip.target} onDismiss={() => setTooltip(null)}/>}
      {story.genres.length > 0 && <div className="ls-genre-line"><span className="ls-small-label">Genres</span><div className="ls-genre-tags">{story.genres.slice(0, 4).map(genre => <span key={genre.id}>{genre.name}</span>)}</div></div>}</section>;

}
function Rhythm({ story, weekdays }) {
  const maxHeat = Math.max(1, ...story.fingerprint.flat());
  const activeDays = story.calendar.filter(day => day.plays > 0).length;
  const countsByPart = Array(4).fill(0);
  story.fingerprint.forEach(hours => hours.forEach((value, hour) => { countsByPart[Math.floor(hour / 6)] += value; }));
  return <section className="ls-chapter" id="listening-rhythm"><SectionTitle title="Listening rhythm"/><div className="ls-calendar-block"><div className="ls-subheading"><h3>Activity</h3><span>{activeDays} / {story.calendar.length}</span></div><ActivityCalendar days={story.calendar} activeDays={activeDays} Artwork={Artwork}/><div className="ls-calendar-caption"><span>{shortDay(story.calendar[0].day)} — {shortDay(story.calendar.at(-1).day)}</span><span>Shade · plays</span></div></div><div className="ls-rhythm-grid"><div className="ls-clock-block"><div className="ls-subheading"><h3>Day & hour</h3><span>UTC+3</span></div><div className="ls-fingerprint-scroll"><div className="ls-fingerprint" role="img" aria-label="Recorded plays by weekday and hour, in Moscow time">{story.fingerprint.map((hours, day) => <div className="ls-fingerprint-row" key={day}><span>{dayLabels[day]}</span>{hours.map((value, hour) => <i key={hour} style={{ '--heat': value / maxHeat }} title={`${dayLabels[day]} ${String(hour).padStart(2, '0')}:00 · ${value} recorded plays`}/>)}</div>)}<div className="ls-hour-labels"><span/>{Array.from({ length: 24 }, (_, hour) => <span key={hour}>{hour % 6 === 0 ? String(hour).padStart(2, '0') : ''}</span>)}</div></div></div><details className="ls-hour-data"><summary>Time-of-day totals</summary><div>{countsByPart.map((count, index) => <span key={index}>{['Night', 'Morning', 'Afternoon', 'Evening'][index]} · {partHours[index]}<b>{fmt(count)} plays</b></span>)}</div></details></div><WeekdayMinutes days={weekdays}/></div></section>;
}
const libraryPageSize = 10;

function Library({ story, artistFilter, setArtistFilter, albumFilter, setAlbumFilter, trackFilter, setTrackFilter, tab, setTab }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('minutes');
  const [limit, setLimit] = useState(libraryPageSize);
  useEffect(() => setLimit(libraryPageSize), [query, sort, tab, artistFilter, albumFilter, trackFilter, story.range.from, story.range.to]);
  useEffect(() => setQuery(''), [artistFilter, albumFilter, trackFilter]);
  const items = useMemo(() => {
    let values = tab === 'recent' ? [...story.selected].reverse().map(play => ({ ...play, id: play.recordKey, name: play.trackName, latest: play.playedAt, plays: null })) : story[tab];
    if (artistFilter) values = values.filter(item => (item.artistId || item.artistName) === artistFilter);
    if (albumFilter && tab !== 'albums') values = values.filter(item => item.albumId === albumFilter);
    if (trackFilter && tab !== 'albums') values = values.filter(item => (tab === 'recent' ? item.trackId : item.id) === trackFilter);
    const term = query.trim().toLowerCase();
    if (term) values = values.filter(item => `${item.name} ${item.artistName} ${item.albumName || ''}`.toLowerCase().includes(term));
    return [...values].sort((a, b) => tab === 'recent' || sort === 'recent' ? Date.parse(b.latest) - Date.parse(a.latest) : sort === 'minutes' ? b.minutes - a.minutes : b.plays - a.plays);
  }, [story, tab, artistFilter, albumFilter, trackFilter, query, sort]);
  const activeAlbum = story.albums.find(album => album.id === albumFilter);
  function clear() { setQuery(''); setArtistFilter(''); setAlbumFilter(''); setTrackFilter(''); }
  function spotifyLink(item) { return /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}(?:[?#].*)?$/.test(item.trackUrl || '') ? item.trackUrl : null; }
  return <section className="ls-chapter ls-library" id="listening-library"><SectionTitle title="Library"/><div className="ls-library-tabs" role="group" aria-label="Library view">{[['tracks', 'Tracks'], ['albums', 'Albums'], ['recent', 'Recent plays']].map(([value, label]) => <button key={value} className={tab === value ? 'active' : ''} aria-pressed={tab === value} onClick={() => { setTab(value); if (value === 'albums') setTrackFilter(''); }}>{label}</button>)}</div><div className="ls-library-controls"><label className="ls-search"><span>Search</span><input type="search" placeholder="Track, album or artist" value={query} onChange={event => setQuery(event.target.value)}/></label><label>Artist<select value={artistFilter} onChange={event => { setArtistFilter(event.target.value); setAlbumFilter(''); setTrackFilter(''); }}><option value="">All artists</option>{story.artists.map(artist => <option key={artist.id} value={artist.id}>{artist.name}</option>)}</select></label>{tab !== 'recent' && <label>Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="plays">Most played</option><option value="recent">Recently logged</option><option value="minutes">Music duration, est.</option></select></label>}</div><div className="ls-library-status" aria-live="polite"><span>{fmt(items.length)} {items.length === 1 ? (tab === 'recent' ? 'play' : tab === 'albums' ? 'album' : 'track') : tab === 'recent' ? 'plays' : tab}{activeAlbum && tab !== 'albums' ? ` from ${activeAlbum.name}` : ''}</span>{(query || artistFilter || albumFilter || trackFilter) && <button onClick={clear}>Clear filters ×</button>}</div>{items.length ? <div className="ls-library-table"><div className="ls-library-table-head" aria-hidden="true"><span>#</span><span>{tab === 'albums' ? 'ALBUM / ARTIST' : 'TRACK / ARTIST'}</span><span>{tab === 'recent' ? 'LOGGED · UTC+3' : 'PLAYS'}</span><span>EST. MIN.</span></div>{items.slice(0, limit).map((item, index) => <div className="ls-library-row" key={item.id}><span className="ls-library-rank">{String(index + 1).padStart(2, '0')}</span><div className="ls-library-title"><Artwork name={item.name} src={item.coverUrl} index={index}/><div>{tab === 'albums' ? <button onClick={() => { setAlbumFilter(item.id); setTab('tracks'); }}>{item.name}<Arrow down/></button> : spotifyLink(item) ? <a href={spotifyLink(item)} target="_blank" rel="noreferrer">{item.name} ↗</a> : <strong>{item.name}</strong>}<span>{item.artistName}</span></div></div><span className="ls-library-count">{tab === 'recent' ? timeLabel(item.latest) : fmt(item.plays)}</span><span className="ls-library-minutes">{Math.round(item.minutes)}</span></div>)}</div> : <div className="ls-library-empty"><h3>No matches.</h3><button onClick={clear}>Clear search & filters</button></div>}{items.length > limit && <button className="ls-show-more" onClick={() => setLimit(limit + libraryPageSize)}>Show {Math.min(libraryPageSize, items.length - limit)} more <Arrow down/></button>}</section>;
}

const pagesBuild = import.meta.env.MODE === 'pages';

export default function ListeningDashboard() {
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [preset, setPresetState] = useState(pagesBuild ? 'all' : 'year');
  const today = todayMoscow();
  const initial = { from: `${today.slice(0, 4)}-01-01`, to: today };
  const [custom, setCustom] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [artistFilter, setArtistFilter] = useState('');
  const [albumFilter, setAlbumFilter] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [libraryTab, setLibraryTab] = useState('recent');
  const libraryFocus = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch(pagesBuild ? '/data/listening.json' : '/api/dashboard', { signal: controller.signal, cache: 'no-store' }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The listening log could not be loaded.');
      if (!Array.isArray(data.plays) || !data.tracks || !data.artists || !data.albums) throw new Error('The listening log has an unsupported format.');
      if (!controller.signal.aborted) setPayload(data);
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message || 'The listening log could not be loaded.'); });
    return () => controller.abort();
  }, [retry]);
  const all = useMemo(() => payload ? enrich({ ...payload, plays: payload.plays.filter(play => play && play.trackId && Number.isFinite(Date.parse(play.playedAt))) }) : [], [payload]);
  const period = pagesBuild ? payload?.period : null;
  const seasons = useMemo(() => wrappedSeasons(all, today), [all, today]);
  const range = useMemo(() => {
    const season = seasons.find(({ year }) => preset === `wrapped-${year}`);
    if (season) return { from: season.from, to: season.to };
    if (period) {
      if (preset === 'custom') return applied;
      if (preset !== 'all') {
        const selected = rangeForPreset(preset, [], period.to);
        return { ...selected, from: selected.from < period.from ? period.from : selected.from };
      }
      return period;
    }
    return preset === 'custom' ? applied : preset === 'year' ? { from: `${today.slice(0, 4)}-01-01`, to: today } : preset === 'all' ? { from: all.at(-1)?.day || today, to: today } : rangeForPreset(preset, []);
  }, [preset, applied, all, today, period, seasons]);
  const firstLoggedDay = all.at(-1)?.day || today;
  const lastLoggedDay = all[0]?.day || today;
  const fullStory = useMemo(() => buildListeningStory(all, { from: firstLoggedDay, to: lastLoggedDay }, 'week'),
    [all, firstLoggedDay, lastLoggedDay]);
  const story = useMemo(() => range.from === firstLoggedDay && range.to === lastLoggedDay
    ? fullStory : buildListeningStory(all, range, 'week'),
    [all, range, firstLoggedDay, lastLoggedDay, fullStory]);
  const replay = useMemo(() => replayCurve(all), [all]);
  const releaseCharts = useMemo(() => releases(story.selected), [story.selected]);
  const weekdays = useMemo(() => weekdayMinutes(story), [story]);
  useEffect(() => { setArtistFilter(''); setAlbumFilter(''); setTrackFilter(''); }, [range.from, range.to]);
  function setPreset(value) {
    if (value === 'custom') {
      const customRange = period && range.from < period.from ? { ...range, from: period.from } : range;
      setCustom(customRange);
      setApplied(customRange);
    }
    setPresetState(value);
  }
  function exploreArtist(id) { setArtistFilter(id); setAlbumFilter(''); setTrackFilter(''); setLibraryTab('tracks'); libraryFocus.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  function exploreAlbum(id) { setArtistFilter(''); setAlbumFilter(id); setTrackFilter(''); setLibraryTab('tracks'); libraryFocus.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  function exploreTrack(id) { setArtistFilter(''); setAlbumFilter(''); setTrackFilter(id); setLibraryTab('recent'); libraryFocus.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  return <main id="content" className="listening-story"><div className="ls-top" id="listening-top"><div className="ls-title-row"><div><h1>{dashboardTitle}</h1></div><a href="https://github.com/husaker/spotify-logger-and-vizer" target="_blank" rel="noreferrer" className="ls-source-link">GitHub ↗</a></div></div>{error && !payload ? <div className="ls-load-error" role="alert"><h2>The log is unavailable.</h2><p>{error}</p><button onClick={() => setRetry(retry + 1)}>Try again</button></div> : !payload ? <div className="ls-loading" role="status"><span>Turning the record over…</span><div/><div/></div> : <><div className="ls-data-status"><span className="ls-status-dot"/><p>{period ? `Listening snapshot · Updated ${longDay(moscowDay(payload.generatedAt))}` : all[0]?.day ? `History through ${longDay(all[0].day)}` : 'Local history'}{(payload.stale || error) && ' · Cached snapshot'}</p></div><PeriodControls period={period} seasons={seasons} preset={preset} setPreset={setPreset} range={range} custom={custom} setCustom={setCustom} applyCustom={() => setApplied(custom)}/>{story.total > 0 && <BigPicture story={story} onArtist={exploreArtist} onAlbum={exploreAlbum} onTrack={exploreTrack}/>}{story.total > 0 ? <><RepeatStreak story={story}/><ListeningDynamics story={story}/></> : null}
      {fullStory.total > 0 && <ArtistWaves story={fullStory} Artwork={Artwork}/>}
      <ReplayCurve replay={replay}/>
      {story.total > 0 && <Rhythm story={story} weekdays={weekdays}/>}
      {story.total > 0 ? <><ReleaseCharts key={range.from + range.to} data={releaseCharts}/><Sound story={story} onAlbum={exploreAlbum}/><div ref={libraryFocus} className="ls-library-anchor"><Library story={story} trackFilter={trackFilter} setTrackFilter={setTrackFilter} artistFilter={artistFilter} setArtistFilter={setArtistFilter} albumFilter={albumFilter} setAlbumFilter={setAlbumFilter} tab={libraryTab} setTab={setLibraryTab}/></div></> : <div className="ls-zero-state"><h3>No plays in this period.</h3><button onClick={() => setPreset('all')}>All time <Arrow/></button></div>}<details className="ls-methods"><summary>About the data</summary><div><p><b>Scope.</b> {payload.localSnapshot?.importedAt && <>Snapshot imported {timeLabel(payload.localSnapshot.importedAt)} (UTC+3). {payload.lastSyncAt && <>Last collector sync: {timeLabel(payload.lastSyncAt)} (UTC+3). </>}</>}Counts describe the events present in this listening log. Missing events cannot be reconstructed, and an empty day does not prove no listening occurred. Dates and time-of-day patterns use UTC+3.</p><p><b>Music duration.</b> Minutes sum cached full-track durations for recorded plays. They are estimates of catalog duration, not measured listening time. {fmt(story.durationKnown)} of {fmt(story.total)} selected plays have a known duration.</p><p><b>First logged vs replay.</b> A track’s first event in all available history is a first logged play; later events are replays. This does not establish when I first heard the track outside this log.</p><p><b>Album covers.</b> The mosaic shows up to 48 albums. Square sizes are grouped by plays or estimated catalog duration, not an exact area scale. Select a cover to explore its tracks.</p><p><b>Artist tags.</b> Genres come from cached primary artist tags, not per-track genre classification. Shares use all selected plays as the denominator. {fmt(story.taggedPlays)} selected plays have a tag.</p><p><b>Artist eras.</b> The top seven artists and top ten tracks are ranked by estimated listening minutes across the full log. The waves show estimated minutes per week.</p><p><b>Weekdays.</b> Averages include days with no logged plays.</p><p><b>Replay curve.</b> The line is the median and the band is the middle 50% of eligible tracks. The full log is used, with at least eight plays within 120 days, a 28-day warm-up at the start of the log, and 120 days of follow-up.</p><p><b>Release years.</b> Years come from album metadata and can reflect reissues. Track lengths use unique tracks in the selected period, with a median shown for decades with at least eight tracks.</p><p><b>Consistency.</b> Identical timestamps count once; the first source row is kept. Repeated tracks at different timestamps remain separate plays. Partial time buckets are retained and marked when selected.</p></div></details></>}</main>;
}
