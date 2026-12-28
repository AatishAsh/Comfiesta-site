import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gamepad2 } from 'lucide-react';
import PacManGame from '../components/PacManGame.jsx';
import { ComicEffect, RetroWindowBar } from '../components/PixelDecor.jsx';

export default function Arcade() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    <main className="bg-arcade-board crt-scanlines relative min-h-[85vh] overflow-hidden border-b-4 border-ink py-8 text-white sm:py-12">
      <ComicEffect
        name="boom"
        eager
        className="animate-float-slow absolute left-6 top-20 z-10 hidden w-36 -rotate-12 lg:block xl:w-44"
      />
      <ComicEffect
        name="pow1"
        eager
        className="animate-float-slow absolute bottom-16 right-8 z-10 hidden w-36 rotate-12 lg:block xl:w-44"
      />
      <div className="animate-arcade-zoom relative z-20 mx-auto max-w-2xl px-4 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="comic-border comic-shadow-sm comic-press inline-flex items-center gap-2 rounded-lg bg-popYellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Exit Cabinet
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded border-2 border-popPink bg-popPink/20 px-3 py-1 font-pixel text-[9px] uppercase text-popPink">
            <Gamepad2 className="h-3.5 w-3.5" />
            CABINET_SCREEN.CRT
          </span>
        </div>

        {/* Zoomed-In Arcade Screen Frame */}
        <section className="pixel-3d-box-cyan overflow-hidden rounded-2xl bg-[#101326]">
          <RetroWindowBar
            title="PAC_MAN.ROM — COMFIESTA 2026"
            bgClass="bg-popYellow"
            textClass="text-ink"
            accent="#ff3b9a"
          />

          <div className="p-4 sm:p-6">
            <PacManGame />
          </div>
        </section>

        <p className="mt-5 text-center font-mono text-xs text-slate-300">
          Eat all pellets to clear the stage! Power pellets turn ghosts blue for bonus
          points.
        </p>
      </div>
    </main>
  );
}
