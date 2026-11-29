import React, { useEffect, useId, useRef, useState } from 'react';
import HoverTooltip from './HoverTooltip.jsx';

const dateLabel = value => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const countLabel = value => `${new Intl.NumberFormat('en-GB').format(value)} ${value === 1 ? 'play' : 'plays'}`;

export default function ActivityCalendar({ days, activeDays }) {
  const [tooltip, setTooltip] = useState(null);
  const [tabDay, setTabDay] = useState(0);
  const buttons = useRef([]);
  const tooltipId = useId();
  const padding = (new Date(`${days[0].day}T00:00:00Z`).getUTCDay() + 6) % 7;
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
    <div className="ls-calendar-frame"><div className="ls-calendar" style={{ '--calendar-weeks': Math.ceil((padding + days.length) / 7) }} role="group" aria-label={`${activeDays} days with recorded plays; daily activity`}>
      {Array.from({ length: padding }, (_, i) => <i className="empty" key={`pad-${i}`} aria-hidden="true"/>)}
      {days.map((day, index) => <button key={day.day} ref={element => { buttons.current[index] = element; }} className={`ls-calendar-day level-${day.level}`}
        tabIndex={tabDay === index ? 0 : -1} aria-label={`${dateLabel(day.day)}: ${countLabel(day.plays)}`}
        aria-describedby={tooltip?.day.day === day.day ? tooltipId : undefined}
        onPointerEnter={event => { if (event.pointerType !== 'touch') show(event, day); }}
        onPointerLeave={event => { if (!event.currentTarget.matches(':focus-visible')) hide(event); }}
        onFocus={event => { setTabDay(index); show(event, day); }} onBlur={hide}
        onPointerUp={event => { if (event.pointerType === 'touch') show(event, day); }}
        onKeyDown={event => navigate(event, index)}/>) }
    </div></div>
    {tooltip && <HoverTooltip id={tooltipId} target={tooltip.target} onDismiss={() => setTooltip(null)} className="ls-activity-tooltip">
      <strong>{dateLabel(tooltip.day.day)}</strong><small>{countLabel(tooltip.day.plays)}</small>
    </HoverTooltip>}
  </>;
}
