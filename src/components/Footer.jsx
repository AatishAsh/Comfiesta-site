import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Mail, MapPin, ArrowUpRight } from 'lucide-react';
import Ticker from './Ticker.jsx';
import { REGISTRATION_META, events } from '../data/events.js';

export default function Footer() {
  return (
    <footer className="border-t-4 border-ink bg-ink text-paper">
      <Ticker
        items={[
          'COMFIESTA 2026',
          'RGCET CSE SYMPOSIUM',
          '1.5 DAYS OF TECH & CHAOS',
          'REGISTER NOW',
          'SEE YOU ON CAMPUS',
        ]}
        bgClass="bg-popPink"
        textClass="text-white"
      />

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        {/* Brand */}
        <div>
          <div className="mb-3 flex items-center gap-3">
            <img
              src="./assets/logos/comfiesta-badge.svg"
              alt="Comfiesta 2026"
              className="h-12 w-12"
            />
            <div>
              <h3 className="font-display text-3xl leading-none tracking-wider text-popYellow">
                COMFIESTA 2026
              </h3>
              <p className="font-mono text-xs text-slate-300">
                {REGISTRATION_META.department}
              </p>
            </div>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-300">
            Intercollege Computer Science &amp; Engineering symposium hosted by{' '}
            <strong className="text-white">{REGISTRATION_META.collegeName}</strong>.
          </p>
        </div>

        {/* Quick Event Links */}
        <div>
          <h4 className="mb-3 font-pixel text-[10px] uppercase tracking-wider text-popCyan">
            All Events
          </h4>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-xs">
            {events.map((ev) => (
              <Link
                key={ev.slug}
                to={`/events/${ev.slug}`}
                className="text-slate-300 transition-colors hover:text-popYellow"
              >
                → {ev.title}
              </Link>
            ))}
          </div>
        </div>

        {/* Contact & Socials */}
        <div>
          <h4 className="mb-3 font-pixel text-[10px] uppercase tracking-wider text-popYellow">
            Connect &amp; Venue
          </h4>
          <div className="space-y-3 font-mono text-xs text-slate-200">
            <a
              href={REGISTRATION_META.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 transition-colors hover:text-popPink"
            >
              <Instagram className="h-4 w-4 text-popPink" />
              <span>{REGISTRATION_META.instagramHandle}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={`mailto:${REGISTRATION_META.email}`}
              className="flex items-center gap-2 transition-colors hover:text-popCyan"
            >
              <Mail className="h-4 w-4 text-popCyan" />
              <span>{REGISTRATION_META.email}</span>
            </a>
            <a
              href={REGISTRATION_META.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-2 transition-colors hover:text-popYellow"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-popYellow" />
              <span>
                {REGISTRATION_META.collegeName}, {REGISTRATION_META.location}
              </span>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t-2 border-white/15 px-4 py-4 text-center font-mono text-[11px] text-slate-400">
        © 2026 Comfiesta · Department of CSE, RGCET. Built with React, Vite &amp; Comic Chaos.
      </div>
    </footer>
  );
}
