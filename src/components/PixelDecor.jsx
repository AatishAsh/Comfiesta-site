import React, { useEffect, useRef, useState } from 'react';

/** Chunky retro pixel arrow cursor sticker */
export function PixelCursorIcon({ className = 'h-9 w-9', fill = '#ffe600' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(3px 3px 0px #0e0e0e)' }}
    >
      <path
        fill={fill}
        stroke="#0e0e0e"
        strokeWidth="2.2"
        strokeLinejoin="miter"
        d="M3 2 L3 19 L8 15 L11.5 22 L15 20.2 L11.6 13.4 L18.5 13.4 Z"
      />
    </svg>
  );
}

/** Die-cut comic starburst sticker cutout */
export function StarburstSticker({
  text = 'POW!',
  bg = '#ffe600',
  textColor = '#0e0e0e',
  className = '',
}) {
  return (
    <div
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        style={{ filter: 'drop-shadow(4px 4px 0px #0e0e0e)' }}
      >
        <polygon
          points="60,3 72,26 98,13 88,40 116,54 88,68 98,95 72,82 60,115 48,82 22,95 32,68 4,54 32,40 22,13 48,26"
          fill="#ffffff"
          stroke="#0e0e0e"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <polygon
          points="60,11 70,30 92,19 83,42 108,54 83,66 92,89 70,78 60,105 50,78 28,89 37,66 12,54 37,42 28,19 50,30"
          fill={bg}
          stroke="#0e0e0e"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <text
          x="60"
          y="65"
          textAnchor="middle"
          fontFamily="Bangers, Impact, sans-serif"
          fontSize="26"
          letterSpacing="1.5"
          fill={textColor}
        >
          {text}
        </text>
      </svg>
    </div>
  );
}

const EFFECT_SRC = {
  bang: './assets/effects/BANG.png',
  boom: './assets/effects/BOOM.png',
  pow: './assets/effects/POW.png',
  pow1: './assets/effects/POW1.png',
  snap: './assets/effects/SNAP.png',
  thwack: './assets/effects/THWACK.png',
};

/** Halftone comic-book onomatopoeia sticker from public/assets/effects with scroll-triggered slam */
export function ComicEffect({
  name = 'pow',
  className = '',
  style,
  eager = false,
}) {
  const src = EFFECT_SRC[name] || EFFECT_SRC.pow;
  const ref = useRef(null);
  const [visible, setVisible] = useState(eager);

  useEffect(() => {
    if (eager) return;
    const el = ref.current;
    if (!el) return;

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -20px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  // Keep layout/positioning classes on the outer wrapper and animate slam on the inner image
  // so Tailwind rotate/float transforms stay independent and clean.
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`comic-effect comic-effect-wrap pointer-events-none select-none ${
        visible ? 'is-visible' : ''
      } ${className}`}
      style={style}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        loading={eager ? 'eager' : 'lazy'}
        className="h-full w-full object-contain"
        style={{
          filter: 'drop-shadow(4px 4px 0px rgba(14, 14, 14, 0.85))',
        }}
      />
    </div>
  );
}

/** Retro OS title bar for pixel-tech window frames */
export function RetroWindowBar({
  title = 'SYSTEM.EXE',
  bgClass = 'bg-ink',
  textClass = 'text-popYellow',
  accent = '#00f0ff',
}) {
  return (
    <div
      className={`flex items-center justify-between border-b-4 border-ink px-3 py-1.5 ${bgClass}`}
    >
      <span className={`font-pixel text-[8px] uppercase tracking-wider ${textClass}`}>
        &gt;_ {title}
      </span>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span className="inline-block h-3 w-3 border-2 border-ink bg-popYellow" />
        <span
          className="inline-block h-3 w-3 border-2 border-ink"
          style={{ backgroundColor: accent }}
        />
        <span className="inline-block h-3 w-3 border-2 border-ink bg-popRed" />
      </div>
    </div>
  );
}
