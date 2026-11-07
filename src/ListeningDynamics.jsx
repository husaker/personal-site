import React, { useEffect, useId, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const fmt = value => new Intl.NumberFormat('en-GB').format(value);
const day = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const monthName = value => new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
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
  const { months, artists } = story.eras;
  const maxShare = Math.max(.01, ...months.flatMap(month => artists.map(artist => month.plays ? (month.counts[artist.id] || 0) / month.plays : 0)));
  const ceiling = Math.ceil(maxShare * 20) * 5;
  function tooltipProps(key, data, bar = false) {
    function show(event) {
      const target = event.currentTarget;
      setTooltip({ key, target, anchor: bar ? target.firstElementChild : target, ...data });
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
      <div className="ls-trend-scroll"><div className="ls-chart ls-weekly-chart">
        <div className="ls-y-axis" aria-hidden="true"><span>{fmt(maximum)}</span><span>{fmt(Math.round(maximum / 2))}</span><span>0</span></div>
        <div className="ls-chart-bars" ref={plot} style={{ '--week-count': story.buckets.length }}>{story.buckets.map((bucket, index) => <div className="ls-bucket-wrap" key={bucket.key}>
          <button className={`ls-bucket ${tooltip?.key === bucket.key ? 'selected' : ''}`} aria-label={`${span(bucket)}: ${fmt(bucket.plays)} plays`}
            {...tooltipProps(bucket.key, { title: span(bucket), detail: `${fmt(bucket.plays)} plays` }, true)}>
            <span className="ls-weekly-bar" style={{ height: `${bucket.plays / maximum * 100}%` }}/>
          </button><span className="ls-bucket-label">{ticks.has(index) ? day(bucket.from) : '\u00a0'}</span>
        </div>)}</div>
      </div></div>
    </section>
    <section className="ls-chapter ls-eras" id="listening-eras" aria-labelledby="ls-eras-heading">
      <div className="ls-section-head"><h2 id="ls-eras-heading">Artist eras</h2><span className="ls-eras-scale" title="Share of all logged plays in each selected month"><span>0%</span><i/><span>{ceiling}%</span></span></div>
      <div className="ls-eras-scroll"><div className="ls-eras-grid" style={{ '--era-months': months.length, minWidth: `${Math.max(270, 138 + months.length * 39)}px` }} role="table" aria-label="Monthly listening shares for the top ten artists in the selected period">
        <div className="ls-era-row ls-era-months" role="row"><span role="columnheader" aria-label="Artist"/>{months.map((month, index) => <span role="columnheader" key={month.key}>{monthName(month.key).split(' ')[0]}{(index === 0 || month.key.slice(5, 7) === '01') && <small>{month.key.slice(0, 4)}</small>}</span>)}</div>
        {artists.map(artist => <div className="ls-era-row" key={artist.id} role="row"><span className="ls-era-artist" role="rowheader" title={artist.name}>{artist.name}</span>{months.map(month => {
          const plays = month.counts[artist.id] || 0;
          const share = month.plays ? plays / month.plays : 0;
          const label = `${artist.name} · ${monthName(month.key)}: ${fmt(plays)} plays · ${Math.round(share * 100)}%${month.partial ? ` · ${span(month)}` : ''}`;
          const key = `${artist.id}:${month.key}`;
          return <span role="cell" key={month.key}><button className={`ls-era-cell ${tooltip?.key === key ? 'selected' : ''}`} style={{ '--era-heat': share / (ceiling / 100) }} aria-label={label}
            {...tooltipProps(key, { title: artist.name, subtitle: `${monthName(month.key)}${month.partial ? ` · ${span(month)}` : ''}`, detail: `${fmt(plays)} plays · ${Math.round(share * 100)}%` })}/></span>;
        })}</div>)}
      </div></div>
    </section>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.anchor} onDismiss={() => setTooltip(null)} className="ls-chart-tooltip">
      <strong>{tooltip.title}</strong>{tooltip.subtitle && <span>{tooltip.subtitle}</span>}<small>{tooltip.detail}</small>
    </HoverTooltip>}
  </>;
}
