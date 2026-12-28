import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, ArrowUpRight } from 'lucide-react';
import { scheduleDays } from '../data/schedule.js';

const trackStyles = {
  General: 'bg-popYellow text-ink',
  Technical: 'bg-popCyan text-ink',
  'Non-Technical': 'bg-popPink text-white',
};

export default function Timeline() {
  const [activeDay, setActiveDay] = useState(scheduleDays[0].id);
  const current = scheduleDays.find((d) => d.id === activeDay) || scheduleDays[0];

  return (
    <div>
      {/* Day Switcher Tabs */}
      <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
        {scheduleDays.map((day) => {
          const isActive = day.id === activeDay;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setActiveDay(day.id)}
              className={`comic-border-thick comic-press rounded-xl px-6 py-3 text-left transition-all ${
                isActive
                  ? 'comic-shadow -translate-y-0.5 text-ink'
                  : 'bg-paper text-ink opacity-85 hover:opacity-100'
              }`}
              style={isActive ? { backgroundColor: day.accent } : undefined}
            >
              <span className="block font-display text-2xl leading-none tracking-wider">
                {day.label}
              </span>
              <span className="block font-mono text-[11px] font-bold uppercase">
                {day.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Comic Strip Panels Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {current.slots.map((slot, idx) => (
          <article
            key={`${current.id}-${idx}`}
            className="comic-border-thick comic-shadow relative flex flex-col justify-between rounded-xl bg-paper p-5"
          >
            {/* Panel Number / Sound Effect */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-ink">
                <Clock className="h-3.5 w-3.5" />
                {slot.time}
              </span>
              <span
                className={`comic-border rounded px-2 py-0.5 font-pixel text-[8px] font-bold uppercase ${
                  trackStyles[slot.track] || 'bg-popYellow text-ink'
                }`}
              >
                {slot.track}
              </span>
            </div>

            <div className="mb-3">
              <div className="mb-1 inline-block rounded bg-ink px-2 py-0.5 font-pixel text-[8px] text-popYellow">
                PANEL {String(idx + 1).padStart(2, '0')} · {slot.panelNote}
              </div>
              <h3 className="font-display text-2xl leading-tight tracking-wide text-ink sm:text-3xl">
                {slot.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-ink/25 pt-3">
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-ink/80">
                <MapPin className="h-3.5 w-3.5" />
                {slot.venue}
              </span>

              {slot.links && slot.links.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {slot.links.map((href) => (
                    <Link
                      key={href}
                      to={href}
                      className="comic-border inline-flex items-center gap-0.5 rounded bg-popYellow px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-ink hover:bg-ink hover:text-popYellow"
                    >
                      Details
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      <p className="mt-6 text-center font-mono text-xs font-bold text-ink/75">
        * Tentative timings — update{' '}
        <code className="rounded border border-ink bg-paper px-1.5 py-0.5">
          src/data/schedule.js
        </code>{' '}
        when final slots are locked.
      </p>
    </div>
  );
}
