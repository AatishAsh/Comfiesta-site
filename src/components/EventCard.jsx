import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Clock,
  Crown,
  Dice5,
  FileText,
  Gamepad2,
  Sparkles,
  Terminal,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';

const iconMap = {
  FileText,
  Zap,
  Sparkles,
  Terminal,
  Crown,
  Dice5,
  Gamepad2,
  Camera,
  Trophy,
};

export default function EventCard({ event, variant = 'technical' }) {
  const Icon = iconMap[event.icon] || Zap;
  const isTech = variant === 'technical';

  if (isTech) {
    // Cyber-Brutalist Card
    return (
      <Link
        to={`/events/${event.slug}`}
        className="group relative flex flex-col justify-between rounded-xl border-4 bg-[#10162b] p-5 text-white transition-all duration-150 hover:-translate-x-1 hover:-translate-y-1"
        style={{
          borderColor: event.accent,
          boxShadow: `7px 7px 0px ${event.accent}`,
        }}
      >
        <div>
          <div className="mb-4 flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded border-2 border-ink px-2.5 py-1 font-pixel text-[9px] font-bold uppercase text-ink"
              style={{ backgroundColor: event.accent }}
            >
              {event.badge}
            </span>
            <span className="font-mono text-xs font-bold text-slate-300">
              {event.prizePool}
            </span>
          </div>

          <div className="mb-3 flex items-start gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-ink text-ink"
              style={{ backgroundColor: event.accent }}
            >
              <Icon className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h3 className="font-display text-3xl leading-none tracking-wide text-white sm:text-4xl">
              {event.title}
            </h3>
          </div>

          <p className="mb-5 text-sm leading-relaxed text-slate-300">
            {event.tagline}
          </p>
        </div>

        <div>
          <div className="mb-4 grid grid-cols-2 gap-2 border-t-2 border-dashed border-slate-700 pt-3 font-mono text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-popCyan" />
              {event.teamSize}
            </span>
            <span className="inline-flex items-center justify-end gap-1.5">
              <Clock className="h-3.5 w-3.5 text-popYellow" />
              {event.day}
            </span>
          </div>

          <div
            className="flex items-center justify-between rounded-lg border-2 border-ink px-4 py-2.5 font-mono text-xs font-bold uppercase text-ink transition-transform group-hover:scale-[1.01]"
            style={{ backgroundColor: event.accent }}
          >
            <span>Rules &amp; Register</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </Link>
    );
  }

  // Pop-Art Sticker Bomb Card (Non-Technical)
  return (
    <Link
      to={`/events/${event.slug}`}
      className="comic-border-thick comic-shadow comic-press group relative flex flex-col justify-between rounded-2xl bg-paper p-5 text-ink"
      style={{
        transform: `rotate(${event.stickerRotate || '0deg'})`,
      }}
    >
      {/* Decorative corner tape */}
      <span
        className="comic-border absolute -top-3 right-5 rounded px-2.5 py-0.5 font-pixel text-[8px] font-bold uppercase text-ink shadow-[2px_2px_0_#0e0e0e]"
        style={{ backgroundColor: event.accent }}
      >
        {event.badge}
      </span>

      <div>
        <div className="mb-4 flex items-center gap-3">
          <div
            className="comic-border flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ink shadow-[3px_3px_0_#0e0e0e]"
            style={{ backgroundColor: event.accent }}
          >
            <Icon className="h-6 w-6 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display text-3xl leading-none tracking-wide text-ink">
              {event.title}
            </h3>
            <span className="font-mono text-[11px] font-bold uppercase text-ink/70">
              {event.format}
            </span>
          </div>
        </div>

        <p className="mb-5 text-sm font-medium leading-relaxed text-ink/85">
          {event.tagline}
        </p>
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink/20 pt-3 font-mono text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded bg-ink px-2 py-0.5 text-popYellow">
            <Trophy className="h-3 w-3" />
            {event.prizePool}
          </span>
          <span className="text-ink/80">{event.teamSize}</span>
        </div>

        <div className="comic-border flex items-center justify-between rounded-lg bg-ink px-4 py-2.5 font-mono text-xs font-bold uppercase text-popYellow transition-colors group-hover:bg-popPink group-hover:text-white">
          <span>View Sticker &amp; Join</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
}
