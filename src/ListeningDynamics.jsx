import React, { useEffect, useId, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const fmt = value => new Intl.NumberFormat('en-GB').format(value);
const day = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });
const span = bucket => `${day(bucket.from)} — ${day(bucket.to)}${bucket.partial ? ' · partial period' : ''}`;

export default function ListeningDynamics({ story }) {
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
    <section className="ls-chapter ls-dynamics" id="listening-change" aria-labelledby="ls-weekly-heading">
      <div className="ls-section-head"><h2 id="ls-weekly-heading">Listening over time</h2><span className="ls-dynamics-unit">Plays / week</span></div>
      <ul className="ls-wave-legend ls-weekly-legend" aria-label="Types of plays">
        <li><i className="ls-first-play"/>First logged</li>
        <li><i className="ls-replay"/>Replays</li>
      </ul>
      <div className="ls-trend-scroll"><div className="ls-chart ls-weekly-chart">
        <div className="ls-y-axis" aria-hidden="true"><span>{fmt(maximum)}</span><span>{fmt(Math.round(maximum / 2))}</span><span>0</span></div>
        <div className="ls-chart-bars" ref={plot} style={{ '--week-count': story.buckets.length }}>{story.buckets.map((bucket, index) => {
          const title = span(bucket);
          const detail = `${fmt(bucket.plays)} ${bucket.plays === 1 ? 'play' : 'plays'}`;
          const firstShare = bucket.plays ? percent.format(bucket.firstPlays / bucket.plays) : null;
          const first = `${fmt(bucket.firstPlays)}${firstShare ? ` · ${firstShare}` : ''}`;
          return <div className="ls-bucket-wrap" key={bucket.key}>
            <button className={`ls-bucket ${tooltip?.key === bucket.key ? 'selected' : ''}`}
              aria-label={`${title}: ${detail}. First logged: ${first}. Replays: ${fmt(bucket.replayPlays)}.`}
              {...tooltipProps(bucket.key, { title, detail, first, replays: fmt(bucket.replayPlays) })}>
              <span className="ls-weekly-bar" style={{ height: `${bucket.plays / maximum * 100}%` }} aria-hidden="true">
                <i className="ls-first-play" style={{ flexGrow: bucket.firstPlays }}/>
                <i className="ls-replay" style={{ flexGrow: bucket.replayPlays }}/>
              </span>
            </button><span className="ls-bucket-label">{ticks.has(index) ? day(bucket.from) : '\u00a0'}</span>
          </div>;
        })}</div>
      </div></div>
    </section>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.anchor} onDismiss={() => setTooltip(null)} className="ls-chart-tooltip">
      <strong>{tooltip.title}</strong><small>{tooltip.detail}</small>
      <span className="ls-wave-tooltip-row"><i className="ls-first-play"/>First logged<b>{tooltip.first}</b></span>
      <span className="ls-wave-tooltip-row"><i className="ls-replay"/>Replays<b>{tooltip.replays}</b></span>
    </HoverTooltip>}
  </>;
}
