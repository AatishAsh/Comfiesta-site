import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ComicEffect } from '../components/PixelDecor.jsx';

export default function NotFound() {
  return (
    <main className="bg-halftone-yellow flex min-h-[70vh] items-center justify-center border-b-4 border-ink px-4 py-16">
      <div className="comic-border-thick comic-shadow-lg relative max-w-lg rounded-2xl bg-paper p-8 text-center">
        <ComicEffect
          name="boom"
          eager
          className="animate-float-slow absolute -right-10 -top-12 z-20 w-28 rotate-12 sm:w-32"
        />
        <span className="comic-border inline-block rounded bg-popPink px-3 py-1 font-pixel text-[9px] uppercase text-white">
          ERROR 404
        </span>
        <h1 className="mt-4 font-display text-6xl uppercase leading-none text-ink sm:text-7xl">
          PANEL MISSING!
        </h1>
        <p className="mt-3 font-mono text-sm font-bold text-ink/80">
          Looks like this page escaped the multiverse. Head back to the Comfiesta 2026
          main stage.
        </p>
        <Link
          to="/"
          className="comic-border-thick comic-shadow comic-press mt-6 inline-flex items-center gap-2 rounded-xl bg-popCyan px-6 py-3 font-mono text-sm font-bold uppercase text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    </main>
  );
}
