import React from 'react';

export default function Ticker({
  items = [],
  bgClass = 'bg-ink',
  textClass = 'text-popYellow',
  reverse = false,
  tilted = false,
}) {
  const repeated = [...items, ...items, ...items, ...items];

  return (
    <div
      className={`ticker-wrap relative z-20 overflow-hidden border-y-4 border-ink py-2.5 ${bgClass} ${
        tilted ? '-rotate-1 scale-[1.02] shadow-[0_6px_0_#0e0e0e]' : ''
      }`}
      aria-hidden="true"
    >
      <div className={reverse ? 'ticker-track-reverse' : 'ticker-track'}>
        {repeated.map((text, idx) => (
          <span
            key={`${text}-${idx}`}
            className={`mx-4 inline-flex items-center gap-4 whitespace-nowrap font-display text-xl tracking-widest sm:text-2xl ${textClass}`}
          >
            <span>{text}</span>
            <span className="inline-block h-2.5 w-2.5 rotate-45 border-2 border-current" />
          </span>
        ))}
      </div>
    </div>
  );
}
