import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const fmt = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const minuteLabel = value => `${fmt.format(value)} min`;
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const shortDay = day => date.format(new Date(day + 'T00:00:00Z'));
const percent = value => Math.round(value * 100) + '%';
const clock = minutes => {
  const seconds = Math.round(minutes * 60);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
const spread = (index, count) => count === 1 ? .5 : index / (count - 1);
function ticksFor(values, limit) {
  const count = Math.min(values.length, limit);
  if (count === 1) return [0];
  return Array.from({ length: count }, (_, i) => Math.round(i * (values.length - 1) / (count - 1)));
}
function ceiling(max) {
  if (max <= 4) return Math.max(1, Math.ceil(max));
  const power = 10 ** Math.floor(Math.log10(max));
  const step = max / power <= 2 ? power / 5 : power / 2;
  return Math.ceil(max / step) * step;
}
const colors = ['var(--acid)', 'var(--orange)', '#386a45', '#ad8137', '#a25458', '#627579', 'var(--ink)'];

function Plot({ label, max, format = value => fmt.format(value), marks, targets = [], children, compact }) {
  const ref = useRef(null);
  const id = useId();
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null);
  const firstMark = marks[0]?.text;
  const lastMark = marks.at(-1)?.text;
  useLayoutEffect(() => { setActive(null); }, [firstMark, lastMark, marks.length]);
  useLayoutEffect(() => {
    const element = ref.current;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(1, entry.contentRect.width)));
    setWidth(Math.max(1, element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const height = compact ? 211 : width < 480 ? 228 : 290;
  const left = 46, right = width - 12, top = 12, bottom = height - 29;
  const x = ratio => left + ratio * Math.max(1, right - left);
  const y = value => bottom - value / max * (bottom - top);
  const tickLimit = width < 400 ? 4 : width < 690 ? 6 : 9;
  const labels = ticksFor(marks, tickLimit);
  const hit = targets[active?.index];
  return <div ref={ref} className="ls-insight-plot">
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={label}>
      {[0, .5, 1].map(part => <g key={part} aria-hidden="true">
        <line x1={left} x2={right} y1={y(max * part)} y2={y(max * part)} className={part ? 'ls-plot-rule' : 'ls-plot-axis'}/>
        <text x={left - 9} y={y(max * part)} dy=".32em" textAnchor="end">{format(max * part)}</text>
      </g>)}
      {labels.map(index => {
        const { at, text } = marks[index];
        return <text key={index} x={x(at)} y={bottom + 18} textAnchor={at < .03 ? 'start' : at > .97 ? 'end' : 'middle'} aria-hidden="true">{text}</text>;
      })}
      {children({ x, y, bottom, width: Math.max(1, right - left) })}
      {hit && targets.length > 1 && <line className="ls-plot-cursor" x1={x(hit.at)} x2={x(hit.at)} y1={top} y2={bottom} pointerEvents="none"/>}
      {targets.map((target, index) => {
        const start = index ? (targets[index - 1].at + target.at) / 2 : 0;
        const end = index < targets.length - 1 ? (target.at + targets[index + 1].at) / 2 : 1;
        const show = event => setActive({ index, anchor: event.currentTarget });
        return <rect key={index} className="ls-plot-hit" x={x(start)} y={top} width={x(end) - x(start)} height={bottom - top}
          tabIndex={index === 0 ? 0 : -1} role="button" aria-label={target.label} aria-describedby={active?.index === index ? id : undefined}
          onPointerEnter={event => { if (event.pointerType !== 'touch') show(event); }}
          onPointerLeave={event => { if (!event.currentTarget.matches(':focus-visible')) setActive(null); }}
          onClick={show} onFocus={show} onBlur={() => setActive(null)} onKeyDown={event => {
            if (event.key === 'Escape') setActive(null);
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(event); }
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const next = event.key === 'ArrowLeft' ? event.currentTarget.previousElementSibling : event.currentTarget.nextElementSibling;
            if (next?.classList.contains('ls-plot-hit')) next.focus();
          }}/>;
      })}
    </svg>
    {hit && active.anchor.isConnected && <HoverTooltip id={id} target={active.anchor} onDismiss={() => setActive(null)} className="ls-chart-tooltip">
      <strong>{hit.title}</strong>{hit.detail && <small>{hit.detail}</small>}{hit.rows?.map((row, index) => <span className="ls-wave-tooltip-row" key={index}><i style={{ background: row.color }}/>{row.name}<b>{minuteLabel(row.minutes)}</b></span>)}
    </HoverTooltip>}
  </div>;
}

function smooth(points) {
  return points.map(([x, y], i) => {
    if (!i) return `M ${x} ${y}`;
    const [px, py] = points[i - 1], mid = (px + x) / 2;
    return `C ${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }).join(' ');
}
function line(points) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
}
function area(upper, lower, path = line) {
  return path(upper) + ' ' + path([...lower].reverse()).replace(/^M/, 'L') + ' Z';
}

export function ArtistWaves({ story, Artwork }) {
  const artists = story.eraArtists;
  const weeks = story.buckets.map((bucket, i) => {
    const rows = artists.map((artist, rank) => ({ name: artist.name, color: colors[rank], minutes: bucket.artistMinutes[artist.id] || 0 }));
    const title = `${shortDay(bucket.from)} — ${shortDay(bucket.to)}`;
    return { at: spread(i, story.buckets.length), text: shortDay(bucket.from), title, rows,
      label: title + ': ' + rows.map(row => `${row.name} ${minuteLabel(row.minutes)}`).join(', '),
      total: rows.reduce((sum, row) => sum + row.minutes, 0) };
  });
  return <section className="ls-chapter" id="listening-eras">
    <div className="ls-section-head"><h2>Artist eras</h2><span className="ls-dynamics-unit">Top {artists.length} · Est. minutes / week</span></div>
    <ul className="ls-wave-legend" aria-label="Top artists">{artists.map((artist, rank) => <li key={artist.id}><i style={{ background: colors[rank] }}/>{artist.name}</li>)}</ul>
    <Plot label="Estimated weekly minutes for the leading artists" max={ceiling(Math.max(...weeks.map(week => week.total)))} marks={weeks} targets={weeks}>
      {({ x, y }) => artists.map((artist, rank) => {
        const lower = weeks.map(week => week.rows.slice(0, rank).reduce((sum, row) => sum + row.minutes, 0));
        if (weeks.length === 1) return <rect key={artist.id} x={x(.42)} width={x(.58) - x(.42)}
          y={y(lower[0] + weeks[0].rows[rank].minutes)} height={y(lower[0]) - y(lower[0] + weeks[0].rows[rank].minutes)} fill={colors[rank]}/>;
        return <path key={artist.id} d={area(weeks.map((week, i) => [x(week.at), y(lower[i] + week.rows[rank].minutes)]),
          weeks.map((week, i) => [x(week.at), y(lower[i])]), smooth)} fill={colors[rank]} className="ls-wave-layer"/>;
      })}
    </Plot>
    <TrackWaves story={story} Artwork={Artwork}/>
  </section>;
}

function TrackWaves({ story, Artwork }) {
  const [hover, setHover] = useState(null);
  useLayoutEffect(() => { setHover(null); }, [story.range.from, story.range.to]);
  const tooltipId = useId();
  const tracks = story.eraTracks;
  const weeks = story.buckets;
  const peak = Math.max(1, ...weeks.flatMap(week => Object.values(week.trackMinutes)));
  const chartWidth = 1000;
  const baseline = 43;
  const center = index => (index + .5) / weeks.length;
  const ticks = ticksFor(weeks, 5);

  return <div className="ls-track-waves">
    <div className="ls-subheading"><h3>Track eras</h3><span>Top {tracks.length} · Est. minutes / week</span></div>
    <ol className="ls-track-waves-list" aria-label="Tracks with the most listening minutes in the selected period">
      {tracks.map((track, rank) => {
        const values = weeks.map(week => week.trackMinutes[track.id] || 0);
        const points = [[0, baseline], ...values.map((value, i) =>
          [center(i) * chartWidth, baseline - value / peak * 38]), [chartWidth, baseline]];
        const shape = area(points, [[0, baseline], [chartWidth, baseline]], smooth);
        return <li key={track.id} className="ls-track-wave-row">
          <div className="ls-track-wave-label">
            <Artwork src={track.coverUrl} name={track.name} index={rank}/>
            <div><strong title={track.name}>{track.name}</strong><span title={track.artistName}>{track.artistName}</span></div>
          </div>
          <div className="ls-track-wave-plot" role="group" aria-label={track.name + ' estimated weekly minutes'}>
            <svg viewBox={`0 0 ${chartWidth} 46`} preserveAspectRatio="none" aria-hidden="true">
              <path d={shape} fill={rank % 3 === 0 ? 'var(--orange)' : rank % 3 === 1 ? 'var(--acid)' : colors[2]}/>
            </svg>
            <div className="ls-track-wave-weeks">
              {weeks.map((week, index) => {
                const title = `${shortDay(week.from)} — ${shortDay(week.to)}`;
                const detail = minuteLabel(values[index]);
                const show = event => setHover({ anchor: event.currentTarget, track, title, detail });
                const hide = event => {
                  const target = event.currentTarget;
                  setHover(current => current?.anchor === target ? null : current);
                };
                return <button key={week.key} type="button" tabIndex={index === 0 ? 0 : -1}
                  aria-label={`${title}: ${detail}`}
                  onPointerEnter={event => { if (event.pointerType !== 'touch') show(event); }}
                  onPointerLeave={event => { if (!event.currentTarget.matches(':focus-visible')) hide(event); }}
                  onFocus={show} onBlur={hide} onClick={show}
                  onKeyDown={event => {
                    if (event.key === 'Escape') hide(event);
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                    event.preventDefault();
                    const target = event.currentTarget;
                    (event.key === 'ArrowLeft' ? target.previousElementSibling : target.nextElementSibling)?.focus();
                  }}/>;
              })}
            </div>
          </div>
        </li>;
      })}
    </ol>
    <div className="ls-track-wave-axis" aria-hidden="true">
      {ticks.map((index, position) => <span key={weeks[index].key} style={{ left: `${center(index) * 100}%` }}
        className={ticks.length === 1 ? '' : position === 0 ? 'first' : position === ticks.length - 1 ? 'last' : ''}>{shortDay(weeks[index].from)}</span>)}
    </div>
    {hover && <HoverTooltip id={tooltipId} target={hover.anchor} onDismiss={() => setHover(null)} className="ls-chart-tooltip">
      <strong>{hover.track.name}</strong><span>{hover.title}</span><small>{hover.detail}</small>
    </HoverTooltip>}
  </div>;
}

function Bars({ label, bars, max, compact, values = false }) {
  const entries = bars.map((bar, i) => {
    const at = (i + .5) / bars.length;
    const detail = bar.value == null ? 'No days in period' : bar.detail;
    return { ...bar, title: bar.text, at, detail, label: `${bar.text}: ${detail}` };
  });
  return <Plot label={label} max={max} marks={entries} targets={entries} compact={compact}>
    {({ x, y, bottom, width }) => entries.map(bar => {
      const size = Math.min(values ? 56 : 28, width / entries.length * .7);
      return <g key={bar.text} aria-hidden="true">
        {bar.value > 0 && <rect x={x(bar.at) - size / 2} y={y(bar.value)} width={size} height={bottom - y(bar.value)} fill={bar.accent ? 'var(--acid)' : 'var(--ink)'}/>}
        {values && bar.value != null && <text x={x(bar.at)} y={y(bar.value) - 6} textAnchor="middle">{Math.round(bar.value)}</text>}
      </g>;
    })}
  </Plot>;
}

export function WeekdayMinutes({ days }) {
  const bars = days.map(({ day, minutes }, index) => ({ text: day, value: minutes, accent: index >= 5,
    detail: `${fmt.format(minutes)} min / day, est.` }));
  return <div className="ls-clock-block">
    <div className="ls-subheading"><h3>Minutes by weekday</h3><span>Avg. / day</span></div>
    <Bars label="Average estimated listening minutes by weekday" bars={bars} max={ceiling(Math.max(...days.map(d => (d.minutes || 0) * 1.11)))} compact values/>
  </div>;
}

export function ReplayCurve({ replay }) {
  if (!replay) return <section className="ls-chapter" id="listening-replays">
    <div className="ls-section-head"><h2>Track replay curve</h2></div>
    <p className="ls-chart-note">Choose a wider period to find tracks with eight or more plays and a full 120 days of follow-up within the selected dates.</p>
  </section>;
  const { points, halfDay } = replay;
  const targets = points.map(point => ({ at: point.day / 120, title: `Day ${point.day}`,
    detail: `${percent(point.median)} median · ${percent(point.low)}–${percent(point.high)} middle 50%`,
    label: `Day ${point.day}: ${percent(point.median)} median` }));
  return <section className="ls-chapter" id="listening-replays">
    <div className="ls-section-head"><h2>Track replay curve</h2></div>
    <p className="ls-chart-note">A typical track reached half of its 120-day plays by day {halfDay}. Day 0 is its first logged play.
      The shaded band shows the middle half of the {fmt.format(replay.trackCount)} tracks that got at least eight plays in those 120 days.</p>
    <Plot label="Cumulative share of plays by days since first logged play" max={1} format={percent}
      marks={points.filter(point => point.day % 20 === 0).map(point => ({ at: point.day / 120, text: point.day === 120 ? '120 days' : point.day }))}
      targets={targets}>
      {({ x, y, bottom }) => <g aria-hidden="true">
        <path className="ls-replay-band" d={area(points.map(p => [x(p.day / 120), y(p.high)]), points.map(p => [x(p.day / 120), y(p.low)]))}/>
        <path className="ls-trend-line" d={line(points.map(p => [x(p.day / 120), y(p.median)]))}/>
        <line className="ls-plot-cursor" x1={x(halfDay / 120)} x2={x(halfDay / 120)} y1={y(.5)} y2={bottom}/>
        <circle cx={x(halfDay / 120)} cy={y(points[halfDay].median)} r="4" fill="var(--orange)" stroke="var(--ink)"/>
        <text x={x(halfDay / 120) + 9} y={y(.5) + 15}>50% by day {halfDay}</text>
      </g>}
    </Plot>
  </section>;
}

function ReleaseYears({ counts }) {
  const years = [...counts.keys()];
  const first = Math.min(...years), last = Math.max(...years);
  const bars = Array.from({ length: last - first + 1 }, (_, index) => {
    const year = first + index;
    const value = counts.get(year) || 0;
    return { text: year, value, detail: `${fmt.format(value)} ${value === 1 ? 'play' : 'plays'}` };
  });
  return <Bars label="Plays by album release year" bars={bars} max={ceiling(Math.max(...counts.values()))}/>;
}

function TrackLengths({ tracks, decades }) {
  const [tooltip, setTooltip] = useState(null);
  const tooltipId = useId();
  const min = Math.min(...tracks.map(track => track.year), ...decades.map(point => point.year));
  const end = Math.max(...tracks.map(track => track.year), min + 1);
  const at = year => (year - min) / (end - min);
  const medianAt = decade => at(Math.min(end, decade + 5));
  const marks = Array.from({ length: end - min + 1 }, (_, i) => ({ at: at(min + i), text: min + i }));
  let longest = tracks[0], shortest = tracks[0];
  for (const track of tracks) {
    if (track.minutes > longest.minutes) longest = track;
    if (track.minutes < shortest.minutes) shortest = track;
  }
  const maximum = Math.ceil((longest.minutes + .5) / 2) * 2;
  const hide = () => setTooltip(null);
  function tooltipHandlers(item) {
    const show = event => setTooltip({ ...item, anchor: event.currentTarget });
    const leave = event => {
      if (!event.currentTarget.matches(':focus-visible')) hide();
    };
    return {
      onPointerEnter: event => { if (event.pointerType !== 'touch') show(event); },
      onPointerLeave: leave,
      onClick: show,
      onFocus: show,
      onBlur: hide,
      onKeyDown: event => { if (event.key === 'Escape') hide(); },
      'aria-describedby': tooltip?.key === item.key ? tooltipId : undefined,
    };
  }
  return <div className="ls-length-chart">
    <div className="ls-subheading"><h3>Track length by release year</h3><span>Min : sec</span></div>
    <p className="ls-chart-note">
      <strong>Longest:</strong> {longest.name}, {longest.artist}, {clock(longest.minutes)}.{' '}
      <strong>Shortest:</strong> {shortest.name}, {shortest.artist}, {clock(shortest.minutes)}.
    </p>
    <Plot label="Track duration by album release year, with decade medians" max={maximum} format={clock} marks={marks}>
      {({ x, y, width }) => <g>
        {tracks.map(track => <circle className="ls-release-dot" key={track.id} cx={x(at(track.year))} cy={y(track.minutes)}
          r={Math.min(8.5, 1.25 + Math.sqrt(track.plays) * .7)}
          {...tooltipHandlers({ key: track.id, title: track.name, detail: `${track.artist} · ${track.year} · ${clock(track.minutes)} · ${track.plays} ${track.plays === 1 ? 'play' : 'plays'}` })}/>)}
        {decades.length > 1 && <path className="ls-trend-line" d={line(decades.map(point => [x(medianAt(point.year)), y(point.minutes)]))}/>}
        {decades.map((point, index) => {
          const position = medianAt(point.year);
          const title = `${point.year}s median`;
          const duration = clock(point.minutes);
          const labelOffset = width < 440 && index % 2 ? 23 : 11;
          return <g key={point.year}>
            <circle tabIndex="0" role="img" aria-label={`${title}: ${duration}`} className="ls-decade-dot" cx={x(position)} cy={y(point.minutes)} r="5"
              {...tooltipHandlers({ key: title, title, detail: `${duration} · ${fmt.format(point.tracks)} tracks` })}/>
            <text className="ls-duration-label" aria-hidden="true" x={x(position)} y={y(point.minutes) - labelOffset}
              textAnchor={position < .04 ? 'start' : position > .96 ? 'end' : 'middle'}>{duration}</text>
          </g>;
        })}
      </g>}
    </Plot>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.anchor} onDismiss={hide} className="ls-chart-tooltip">
      <strong>{tooltip.title}</strong><small>{tooltip.detail}</small>
    </HoverTooltip>}
  </div>;
}

export function ReleaseCharts({ data }) {
  if (!data.counts.size) return null;
  return <section className="ls-chapter" id="listening-releases">
    <div className="ls-section-head"><h2>Plays by release year</h2><span className="ls-dynamics-unit">Plays</span></div>
    <ReleaseYears counts={data.counts}/>
    {data.tracks.length > 0 && <TrackLengths tracks={data.tracks} decades={data.decades}/>}
  </section>;
}
