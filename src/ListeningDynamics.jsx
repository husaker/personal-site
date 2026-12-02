import React, { useEffect, useId, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const fmt = value => new Intl.NumberFormat('en-GB').format(value);
const day = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });
const span = bucket => `${day(bucket.from)} — ${day(bucket.to)}${bucket.partial ? ' · partial period' : ''}`;

function WeeklyChart({ story, album = false }) {
  const [tooltip, setTooltip] = useState(null);
  const tooltipId = useId();
  const plot = useRef(null);
  const [tickCapacity, setTickCapacity] = useState(5);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setTickCapacity(Math.max(2, Math.min(5, Math.floor(entry.contentRect.width / 100) + 1))));
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { setTooltip(null); }, [story.range.from, story.range.to]);
  const maximum = Math.max(1, ...story.buckets.map(bucket => bucket.plays));
  const axis = album ? ['100%', '50%', '0%'] : [fmt(maximum), fmt(Math.round(maximum / 2)), '0'];
  const tickCount = Math.min(tickCapacity, story.buckets.length);
  const ticks = new Set(Array.from({ length: tickCount }, (_, index) => Math.round(index * (story.buckets.length - 1) / Math.max(1, tickCount - 1))));
  function tooltipProps(key, data) {
    function show(event) {
      const target = event.currentTarget;
      setTooltip({ key, target, anchor: target.firstElementChild, ...data });
    }
    function hide(event) {
      const target = event.currentTarget;
      setTooltip(current => current?.target === target ? null : current);
    }
    return {
      'aria-describedby': tooltip?.key === key ? tooltipId : undefined,
      onPointerEnter: event => { if (event.pointerType !== 'touch') show(event); },
      onPointerLeave: event => { if (!event.currentTarget.matches(':focus-visible')) hide(event); },
      onFocus: event => { if (event.currentTarget.matches(':focus-visible')) show(event); },
      onBlur: hide,
      onPointerUp: event => { if (event.pointerType === 'touch') show(event); },
      onKeyDown: event => { if (event.key === 'Escape') setTooltip(null); },
    };
  }
  return <>
      <div className="ls-trend-scroll"><div className={`ls-chart ls-weekly-chart${album ? ' ls-album-share-chart' : ''}`}>
        <div className="ls-y-axis" aria-hidden="true">{axis.map((label, index) => <span key={index}>{label}</span>)}</div>
        <div className="ls-chart-bars" ref={plot} style={{ '--week-count': story.buckets.length }}>{story.buckets.map((bucket, index) => {
          const title = span(bucket);
          const detail = `${fmt(bucket.plays)} ${bucket.plays === 1 ? 'play' : 'plays'}`;
          const firstShare = bucket.plays ? percent.format(bucket.firstPlays / bucket.plays) : null;
          const first = `${fmt(bucket.firstPlays)}${firstShare ? ` · ${firstShare}` : ''}`;
          const otherPlays = bucket.plays - bucket.albumPlays;
          const breakdown = album ? [
            { color: 'ls-album-run', label: 'Album runs', count: bucket.albumPlays },
            { color: 'ls-replay', label: 'Other plays', count: otherPlays },
          ] : [
            { color: 'ls-first-play', label: 'First logged', count: bucket.firstPlays, value: first },
            { color: 'ls-replay', label: 'Replays', count: bucket.replayPlays, value: fmt(bucket.replayPlays) },
          ];
          const emptyAlbumWeek = album && !bucket.plays;
          const summary = emptyAlbumWeek ? 'No logged plays' : detail;
          const rows = emptyAlbumWeek ? [] : breakdown.map(row => ({
            ...row,
            value: row.value ?? `${fmt(row.count)} · ${percent.format(row.count / bucket.plays)}`,
          }));
          const height = album && bucket.plays ? 100 : bucket.plays / maximum * 100;
          const description = [summary, ...rows.map(row => `${row.label}: ${row.value}`)].join('. ');
          return <div className="ls-bucket-wrap" key={bucket.key}>
            <button className={`ls-bucket ${tooltip?.key === bucket.key ? 'selected' : ''}`}
              aria-label={`${title}: ${description}`}
              {...tooltipProps(bucket.key, { title, detail: summary, rows })}>
              <span className="ls-weekly-bar" style={{ height: `${height}%` }} aria-hidden="true">
                {breakdown.map(row => <i key={row.label} className={row.color} style={{ flexGrow: row.count }}/>)}
              </span>
            </button><span className="ls-bucket-label">{ticks.has(index) ? day(bucket.from) : '\u00a0'}</span>
          </div>;
        })}</div>
      </div></div>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.anchor} onDismiss={() => setTooltip(null)} className="ls-chart-tooltip">
      <strong>{tooltip.title}</strong><small>{tooltip.detail}</small>
      {tooltip.rows.map(row => <span className="ls-wave-tooltip-row" key={row.label}>
        <i className={row.color}/>{row.label}<b>{row.value}</b>
      </span>)}
    </HoverTooltip>}
  </>;
}


export default function ListeningDynamics({ story }) {
  return <section className="ls-chapter ls-dynamics" id="listening-change" aria-labelledby="ls-weekly-heading">
    <div className="ls-section-head"><h2 id="ls-weekly-heading">Listening over time</h2><span className="ls-dynamics-unit">Plays / week</span></div>
    <ul className="ls-wave-legend ls-weekly-legend" aria-label="Types of plays">
      <li><i className="ls-first-play"/>First logged</li>
      <li><i className="ls-replay"/>Replays</li>
    </ul>
    <WeeklyChart story={story}/>
    <div className="ls-album-share">
      <div className="ls-subheading"><h3>Album listening</h3><span><b>{percent.format(story.albumPlays / story.total)}</b> of plays</span></div>
      <p className="ls-chart-note">Share of plays in runs of two or more different tracks from the same album, with no more than 30 minutes between logged starts.</p>
      <ul className="ls-wave-legend ls-weekly-legend" aria-label="Album listening breakdown">
        <li><i className="ls-album-run"/>Album runs</li>
        <li><i className="ls-replay"/>Other plays</li>
      </ul>
      <WeeklyChart story={story} album/>
    </div>
  </section>;
}
