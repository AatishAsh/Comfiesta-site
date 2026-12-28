import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import { events, getEventBySlug } from '../data/events.js';
import { ComicEffect } from '../components/PixelDecor.jsx';
import ScrollReveal from '../components/ScrollReveal.jsx';
import NotFound from './NotFound.jsx';

export default function EventDetail() {
  const { slug } = useParams();
  const event = getEventBySlug(slug);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  if (!event) return <NotFound />;

  const isTech = event.category === 'technical';
  const otherEvents = events.filter((e) => e.slug !== event.slug).slice(0, 3);

  return (
    <main
      className={`min-h-screen border-b-4 border-ink pb-20 pt-8 ${
        isTech ? 'bg-cyber-grid text-white' : 'bg-halftone-paper text-ink'
      }`}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Back button */}
        <Link
          to="/"
          className={`comic-border comic-shadow-sm comic-press mb-6 inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold uppercase ${
            isTech ? 'bg-paper text-ink' : 'bg-popYellow text-ink'
          }`}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        {/* Hero Banner Card */}
        <section
          className="relative rounded-2xl border-4 p-6 sm:p-8"
          style={{
            backgroundColor: isTech ? '#10162b' : '#fff7e8',
            borderColor: isTech ? event.accent : '#0e0e0e',
            boxShadow: `9px 9px 0px ${isTech ? event.accent : '#0e0e0e'}`,
          }}
        >
          <ComicEffect
            name={isTech ? 'bang' : 'pow'}
            eager
            className="animate-float-slow absolute -right-4 -top-8 z-20 hidden w-28 rotate-12 sm:block md:w-36"
          />
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <span
              className="comic-border rounded px-2.5 py-1 font-pixel text-[9px] font-bold uppercase text-ink"
              style={{ backgroundColor: event.accent }}
            >
              {event.category === 'technical' ? 'TECHNICAL' : 'NON-TECHNICAL'}
            </span>
            <span
              className={`rounded border-2 px-2.5 py-1 font-pixel text-[9px] uppercase ${
                isTech
                  ? 'border-white/40 text-white'
                  : 'border-ink bg-ink text-popYellow'
              }`}
            >
              {event.badge}
            </span>
          </div>

          <h1
            className={`font-display text-5xl uppercase leading-none tracking-wider sm:text-7xl ${
              isTech ? 'text-white' : 'text-ink'
            }`}
          >
            {event.title}
          </h1>

          <p
            className={`mt-3 max-w-2xl text-lg font-medium sm:text-xl ${
              isTech ? 'text-slate-200' : 'text-ink/85'
            }`}
          >
            {event.description}
          </p>

          {/* Key Metadata Grid */}
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, label: 'Team Size', value: event.teamSize },
              { icon: Ticket, label: 'Entry Fee', value: event.fee },
              { icon: Trophy, label: 'Prize Pool', value: event.prizePool },
              { icon: Calendar, label: 'Day', value: event.day },
            ].map((meta) => {
              const Icon = meta.icon;
              return (
                <div
                  key={meta.label}
                  className={`rounded-xl border-2 p-3.5 ${
                    isTech
                      ? 'border-white/25 bg-white/5 text-white'
                      : 'border-ink bg-cream text-ink'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase opacity-75">
                    <Icon className="h-3.5 w-3.5" />
                    {meta.label}
                  </div>
                  <div className="mt-1 font-display text-2xl tracking-wide">
                    {meta.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Schedule, Venue & Google Form CTA */}
          <div className="mt-7 flex flex-col justify-between gap-5 border-t-2 border-dashed border-current/25 pt-6 sm:flex-row sm:items-center">
            <div className="space-y-2 font-mono text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" style={{ color: isTech ? event.accent : '#ff3b9a' }} />
                <span>{event.timeSlot}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0" style={{ color: isTech ? event.accent : '#ff3b9a' }} />
                <span>{event.venue}</span>
              </div>
            </div>

            <a
              href={event.formUrl}
              target="_blank"
              rel="noreferrer"
              className="comic-border-thick comic-shadow comic-press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-6 py-4 font-mono text-sm font-bold uppercase text-ink"
              style={{ backgroundColor: event.accent }}
            >
              Register via Google Form
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </section>

        {/* Rules + Coordinators */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <ScrollReveal
            as="section"
            variant="left"
            className={`comic-border-thick comic-shadow rounded-2xl p-6 lg:col-span-8 ${
              isTech ? 'bg-[#10162b] text-white border-white/80' : 'bg-paper text-ink'
            }`}
          >
            <h2 className="font-display text-3xl uppercase tracking-wide">
              Rules &amp; Format
            </h2>
            <ul className="mt-4 space-y-3">
              {event.rules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm leading-relaxed sm:text-base">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0"
                    style={{ color: isTech ? event.accent : '#0e0e0e' }}
                  />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </ScrollReveal>

          <ScrollReveal
            as="aside"
            variant="right"
            delay={100}
            className={`comic-border-thick comic-shadow rounded-2xl p-6 lg:col-span-4 ${
              isTech ? 'bg-popYellow text-ink' : 'bg-popCyan text-ink'
            }`}
          >
            <h2 className="font-display text-3xl uppercase tracking-wide">
              Coordinators
            </h2>
            <div className="mt-4 space-y-3">
              {event.coordinators.map((person) => (
                <div
                  key={person.name}
                  className="comic-border rounded-xl bg-paper p-3.5 text-ink"
                >
                  <div className="font-bold">{person.name}</div>
                  <a
                    href={`tel:${person.phone.replace(/\s+/g, '')}`}
                    className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-ink hover:text-popPink"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {person.phone}
                  </a>
                </div>
              ))}
            </div>
            <p className="mt-4 font-mono text-[11px] font-bold text-ink/75">
              Need team help or have rule doubts? Ping a coordinator directly.
            </p>
          </ScrollReveal>
        </div>

        {/* More Events */}
        <section className="mt-12">
          <ScrollReveal variant="up">
            <h2
              className={`mb-4 font-display text-3xl uppercase tracking-wide ${
                isTech ? 'text-popYellow' : 'text-ink'
              }`}
            >
              Explore More Events
            </h2>
          </ScrollReveal>
          <div className="grid gap-4 sm:grid-cols-3">
            {otherEvents.map((other, idx) => (
              <ScrollReveal key={other.slug} variant="pop" delay={idx * 80}>
                <Link
                  to={`/events/${other.slug}`}
                  className="comic-border comic-shadow-sm comic-press block rounded-xl bg-paper p-4 text-ink"
                >
                  <span
                    className="inline-block rounded border border-ink px-2 py-0.5 font-pixel text-[8px] uppercase"
                    style={{ backgroundColor: other.accent }}
                  >
                    {other.badge}
                  </span>
                  <div className="mt-2 font-display text-2xl leading-none">
                    {other.title}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-ink/70">
                    {other.teamSize} · {other.prizePool}
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
