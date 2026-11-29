import React, { useEffect, useId, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const dateLabel = value => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const fmt = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
const countLabel = value => `${fmt.format(value)} ${value === 1 ? 'play' : 'plays'}`;

export default function ActivityCalendar({ days, activeDays, Artwork }) {
  const [tooltip, setTooltip] = useState(null);
  const [tabDay, setTabDay] = useState(0);
  const buttons = useRef([]);
  const tooltipId = useId();
  const padding = (new Date(`${days[0].day}T00:00:00Z`).getUTCDay() + 6) % 7;
  const weeks = Math.ceil((padding + days.length) / 7);
  const peak = Math.max(1, ...days.map(day => day.plays));
  const months = [];
  days.forEach(({ day }, index) => {
    if (!index || day.slice(0, 7) !== days[index - 1].day.slice(0, 7)) {
      const week = Math.floor((padding + index) / 7);
      if (!months.length || week - months.at(-1).week >= 2) months.push({ day, week });
    }
  });
  useEffect(() => { setTooltip(null); setTabDay(0); }, [days[0].day, days.at(-1).day]);
  function show(event, day) { setTooltip({ day, target: event.currentTarget }); }
  function hide(event) {
    const target = event.currentTarget;
    setTooltip(current => current?.target === target ? null : current);
  }
  function navigate(event, index) {
    if (event.key === 'Escape') { setTooltip(null); return; }
    const offsets = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? days.length - 1 : index + offsets[event.key];
    if (!Number.isFinite(next)) return;
    event.preventDefault();
    buttons.current[Math.max(0, Math.min(days.length - 1, next))]?.focus();
  }
  return <>
    <div className="ls-calendar-frame" style={{ '--calendar-weeks': weeks }}>
      <div className="ls-calendar-months" aria-hidden="true">
        {months.map(({ day, week }) => <span key={day} style={{ left: `${week / weeks * 100}%` }}>
          {monthLabel.format(new Date(`${day}T00:00:00Z`))}
        </span>)}
      </div>
      <div className="ls-calendar" role="group" aria-label={`${activeDays} days with recorded plays; daily activity by play count`}>
        {Array.from({ length: padding }, (_, i) => <i className="empty" key={`pad-${i}`} aria-hidden="true"/>)}
        {days.map((day, index) => {
          const intensity = day.plays / peak;
          return <button key={day.day} ref={element => { buttons.current[index] = element; }} className="ls-calendar-day"
            tabIndex={tabDay === index ? 0 : -1} aria-label={`${dateLabel(day.day)}: ${countLabel(day.plays)}`}
            aria-describedby={tooltip?.day.day === day.day ? tooltipId : undefined}
            onPointerEnter={event => { if (event.pointerType !== 'touch') show(event, day); }}
            onPointerLeave={event => { if (!event.currentTarget.matches(':focus-visible')) hide(event); }}
            onFocus={event => { setTabDay(index); show(event, day); }} onBlur={hide}
            onPointerUp={event => { if (event.pointerType === 'touch') show(event, day); }}
            onKeyDown={event => navigate(event, index)}>
            <span aria-hidden="true" className="ls-calendar-mark"
              style={{ '--play-intensity': `${intensity * 100}%` }}/>
          </button>;
        })}
      </div>
    </div>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.target} onDismiss={() => setTooltip(null)} className="ls-activity-tooltip">
      {tooltip.day.topTrack ? <div className="ls-activity-tip-track">
        <Artwork key={tooltip.day.topTrack.coverUrl} src={tooltip.day.topTrack.coverUrl} name={tooltip.day.topTrack.name} eager/>
        <div className="ls-activity-tip-info">
          <strong>{tooltip.day.topTrack.name}</strong>
          <dl>
            <div><dt>Plays</dt><dd>{fmt.format(tooltip.day.plays)}</dd></div>
            <div><dt>Minutes, est.</dt><dd>{tooltip.day.minutes > 0 ? fmt.format(tooltip.day.minutes) : '—'}</dd></div>
          </dl>
        </div>
      </div> : <><strong>{dateLabel(tooltip.day.day)}</strong><small>No logged plays</small></>}
    </HoverTooltip>}
  </>;
}
