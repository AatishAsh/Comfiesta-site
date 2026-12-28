import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Code2,
  Gamepad2,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import Ticker from '../components/Ticker.jsx';
import EventCard from '../components/EventCard.jsx';
import Timeline from '../components/Timeline.jsx';
import ArcadeViewer from '../components/ArcadeViewer.jsx';
import ScrollReveal from '../components/ScrollReveal.jsx';
import {
  ComicEffect,
  PixelCursorIcon,
  RetroWindowBar,
  StarburstSticker,
} from '../components/PixelDecor.jsx';
import {
  REGISTRATION_META,
  technicalEvents,
  nonTechnicalEvents,
} from '../data/events.js';
import { sponsorTiers } from '../data/sponsors.js';
import { teamMembers } from '../data/team.js';
import { faqs } from '../data/faqs.js';

export default function Home() {
  const [openFaq, setOpenFaq] = useState(0);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="overflow-x-hidden">
      {/* ==================== 1. HERO / BANNER (Retro Pixel + 3D Pop) ==================== */}
      <section className="bg-hero-grid relative overflow-hidden border-b-4 border-ink pb-14 pt-10 text-white sm:pb-20 sm:pt-14">
        <ComicEffect
          name="pow1"
          eager
          className="animate-float-slow absolute right-4 top-4 z-10 hidden w-28 rotate-12 opacity-95 lg:block xl:w-36"
        />
        <ComicEffect
          name="boom"
          eager
          className="absolute bottom-2 left-2 z-10 hidden w-24 -rotate-6 opacity-90 xl:block xl:w-28"
        />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center gap-2.5">
              <span className="comic-border rounded bg-popYellow px-3 py-1 font-pixel text-[9px] font-bold uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
                RGCET · DEPT OF CSE
              </span>
              <span className="comic-border rounded bg-popCyan px-3 py-1 font-pixel text-[9px] font-bold uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
                {REGISTRATION_META.datesLabel}
              </span>
            </div>

            <h1 className="pixel-3d-text font-display text-6xl uppercase leading-[0.95] tracking-wider text-popYellow sm:text-7xl lg:text-8xl">
              COMFIESTA
              <span className="pixel-3d-text-cyan mt-1 block text-popPink">2026</span>
            </h1>

            <div className="pixel-3d-box mt-6 max-w-xl overflow-hidden rounded-xl bg-paper">
              <RetroWindowBar
                title="COMFIESTA_2026.EXE"
                bgClass="bg-ink"
                textClass="text-popGreen"
                accent="#ff3b9a"
              />
              <p className="px-5 py-4 text-base font-medium leading-relaxed text-ink sm:text-lg">
                The loudest intercollege <strong>Computer Science &amp; Engineering</strong>{' '}
                symposium at <strong>RGCET</strong> — 9 battle-ready events, 1.5 days of
                code, trivia, AI prompts, gaming, box cricket, and pure comic-book chaos.
              </p>
            </div>

            {/* Primary CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollTo('technical')}
                className="comic-border-thick comic-shadow comic-press inline-flex items-center gap-2 rounded-xl bg-popYellow px-6 py-3.5 font-mono text-sm font-bold uppercase text-ink"
              >
                <Zap className="h-4 w-4 fill-ink" />
                Explore 9 Events
              </button>
              <button
                type="button"
                onClick={() => scrollTo('schedule')}
                className="comic-border-thick comic-shadow comic-press inline-flex items-center gap-2 rounded-xl bg-popCyan px-6 py-3.5 font-mono text-sm font-bold uppercase text-ink"
              >
                <Calendar className="h-4 w-4" />
                View Schedule
              </button>
            </div>

            {/* Quick Stat Stickers */}
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {[
                { val: '09', label: 'Events', bg: 'bg-popPink text-white' },
                { val: '1.5', label: 'Days', bg: 'bg-popYellow text-ink' },
                { val: '₹40K+', label: 'Prize Pool*', bg: 'bg-popGreen text-ink' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`comic-border comic-shadow-sm rounded-xl p-3 text-center ${stat.bg}`}
                >
                  <div className="font-display text-3xl leading-none tracking-wide">
                    {stat.val}
                  </div>
                  <div className="mt-1 font-pixel text-[8px] uppercase">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Transparent Floating 3D Arcade Cabinet */}
          <div className="relative lg:col-span-5">
            <StarburstSticker
              text="PLAY!"
              bg="#ffe600"
              className="animate-float-slow pointer-events-none absolute -left-2 -top-4 z-20 h-20 w-20 sm:-left-6 sm:h-24 sm:w-24"
            />
            <ArcadeViewer />
          </div>
        </div>
      </section>

      {/* Diagonal Marquee Ticker */}
      <div className="relative -mt-3 overflow-hidden py-3">
        <Ticker
          items={[
            'COMFIESTA 2026',
            '4 TECHNICAL EVENTS',
            '5 NON-TECH EVENTS',
            'RGCET PUDUCHERRY',
            'REGISTER VIA GOOGLE FORM',
          ]}
          bgClass="bg-popYellow"
          textClass="text-ink"
          tilted
        />
      </div>

      {/* ==================== 2. ABOUT SYMPOSIUM (Classic Halftone Comic) ==================== */}
      <section
        id="about"
        className="bg-halftone-paper relative overflow-hidden border-b-4 border-ink py-16 sm:py-20"
      >
        <ComicEffect
          name="pow"
          className="animate-float-slow absolute right-4 top-4 z-10 hidden w-28 rotate-6 md:block lg:w-36"
        />
        <ComicEffect
          name="snap"
          className="absolute bottom-2 left-3 z-10 hidden w-28 -rotate-12 lg:block xl:w-32"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="comic-border inline-block rounded bg-popYellow px-3 py-1 font-pixel text-[9px] uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
                ISSUE #01 · ORIGIN STORY
              </span>
              <h2 className="mt-3 font-display text-5xl uppercase tracking-wide text-ink sm:text-6xl">
                About Comfiesta 2026
              </h2>
            </div>
            <span className="comic-border rounded-lg bg-popPink px-3 py-1.5 font-mono text-xs font-bold uppercase text-white shadow-[3px_3px_0_#0e0e0e]">
              Intercollege · CSE
            </span>
          </ScrollReveal>

          <div className="grid gap-8 lg:grid-cols-12">
            {/* Speech Bubble Main Panel */}
            <ScrollReveal variant="left" delay={80} className="lg:col-span-7">
              <div className="comic-border-thick comic-shadow speech-tail relative rounded-2xl bg-paper p-6 sm:p-8">
                <p className="text-lg font-medium leading-relaxed text-ink sm:text-xl">
                  Hosted by the <strong>Department of Computer Science &amp; Engineering</strong>{' '}
                  at <strong>Rajiv Gandhi College of Engineering and Technology (RGCET)</strong>,
                  Comfiesta 2026 brings coders, researchers, prompt engineers, gamers,
                  photographers, and cricket squads onto one electrifying campus stage.
                </p>
                <p className="mt-4 text-base leading-relaxed text-ink/80">
                  Whether you are pitching your breakthrough paper, racing the buzzer in
                  Tech Quiz, out-prompting rivals in Gen-AI, or chasing sixes on Day 2 in
                  Box Cricket—every event has its own dedicated page with full rules and
                  instant Google Form registration.
                </p>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3 pl-2">
                <span className="comic-border inline-flex items-center gap-1.5 rounded-full bg-popCyan px-4 py-1.5 font-mono text-xs font-bold text-ink">
                  <Sparkles className="h-3.5 w-3.5" /> Certificates for All
                </span>
                <span className="comic-border inline-flex items-center gap-1.5 rounded-full bg-popYellow px-4 py-1.5 font-mono text-xs font-bold text-ink">
                  <Trophy className="h-3.5 w-3.5" /> Cash Prizes &amp; Trophies
                </span>
                <span className="comic-border inline-flex items-center gap-1.5 rounded-full bg-popGreen px-4 py-1.5 font-mono text-xs font-bold text-ink">
                  <Users className="h-3.5 w-3.5" /> Open to All Colleges
                </span>
              </div>
            </ScrollReveal>

            {/* Comic Fact Panels */}
            <div className="grid grid-cols-2 gap-4 lg:col-span-5">
              {[
                {
                  title: '4 TECH',
                  sub: 'Paper, Quiz, Prompt Battle & Syntax Challenges',
                  bg: 'bg-popCyan',
                },
                {
                  title: '5 NON-TECH',
                  sub: 'Chess, Mini Games, E-Sports, Photo Dump & Box Cricket',
                  bg: 'bg-popPink text-white',
                },
                {
                  title: 'DAY 1 FULL',
                  sub: 'Inauguration, tech tracks, qualifiers & spot games',
                  bg: 'bg-popYellow',
                },
                {
                  title: 'DAY 2 HALF',
                  sub: 'Box cricket, finals, judging & valedictory awards',
                  bg: 'bg-cream',
                },
              ].map((box, idx) => (
                <ScrollReveal
                  key={box.title}
                  variant="pop"
                  delay={120 + idx * 80}
                  className={`comic-border-thick comic-shadow flex flex-col justify-between rounded-xl p-4 ${box.bg}`}
                >
                  <h3 className="font-display text-2xl leading-none tracking-wide sm:text-3xl">
                    {box.title}
                  </h3>
                  <p className="mt-2 font-mono text-[11px] font-bold leading-snug">
                    {box.sub}
                  </p>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 3. TECHNICAL EVENTS (Cyber-Brutalist Grid) ==================== */}
      <section
        id="technical"
        className="bg-cyber-grid crt-scanlines relative overflow-hidden border-b-4 border-ink py-16 text-white sm:py-20"
      >
        <ComicEffect
          name="bang"
          className="absolute right-4 top-4 z-10 hidden w-32 rotate-6 md:block lg:w-40"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded border-2 border-popCyan bg-popCyan/15 px-3 py-1 font-pixel text-[9px] uppercase text-popCyan shadow-[3px_3px_0_#00f0ff]">
                <Code2 className="h-3.5 w-3.5" />
                TRACK_01.SYS · CYBER-BRUTALIST
                <span className="animate-blink-step ml-1 inline-block h-2 w-2 bg-popGreen" />
              </span>
              <h2 className="pixel-3d-text-cyan mt-3 font-display text-5xl uppercase tracking-wider text-white sm:text-6xl">
                Technical <span className="text-popCyan">Events</span>
              </h2>
            </div>
            <p className="max-w-sm font-mono text-xs text-slate-300">
              Click any card to open its full rulebook, venue, time slot, coordinator
              contacts, and Google Form registration link.
            </p>
          </ScrollReveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {technicalEvents.map((event, idx) => (
              <ScrollReveal key={event.slug} variant="pop" delay={idx * 90}>
                <EventCard event={event} variant="technical" />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 4. NON-TECHNICAL EVENTS (Pop-Art Sticker Bomb) ==================== */}
      <section
        id="non-technical"
        className="bg-halftone-pink relative overflow-hidden border-b-4 border-ink py-16 sm:py-20"
      >
        <ComicEffect
          name="boom"
          className="absolute -right-4 top-3 z-10 hidden w-32 rotate-12 md:block lg:w-40"
        />
        <ComicEffect
          name="thwack"
          className="absolute bottom-3 left-3 z-10 hidden w-28 -rotate-6 lg:block xl:w-32"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="comic-border inline-flex items-center gap-1.5 rounded bg-popYellow px-3 py-1 font-pixel text-[9px] uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
                <Gamepad2 className="h-3.5 w-3.5" />
                TRACK 02 · STICKER BOMB
              </span>
              <h2 className="mt-3 font-display text-5xl uppercase tracking-wide text-ink sm:text-6xl">
                Non-Technical Events
              </h2>
            </div>
            <div className="sticker-cutout inline-flex -rotate-1 items-center gap-2 rounded-lg bg-paper px-3.5 py-2 font-mono text-xs font-bold text-ink">
              <PixelCursorIcon className="h-5 w-5" fill="#ff3b9a" />
              Pick a sticker &amp; jump in!
            </div>
          </ScrollReveal>

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {nonTechnicalEvents.map((event, idx) => (
              <ScrollReveal key={event.slug} variant="tilt" delay={idx * 85}>
                <EventCard event={event} variant="non-technical" />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary Marquee */}
      <Ticker
        items={[
          'PAPER PRESENTATION',
          'TECH QUIZ',
          'PROMPT BATTLE',
          'SYNTAX CHALLENGES',
          'CHESS',
          'MINI GAMES',
          'E-SPORTS',
          'PHOTO DUMP',
          'BOX CRICKET',
        ]}
        bgClass="bg-ink"
        textClass="text-popCyan"
        reverse
      />

      {/* ==================== 5. SCHEDULE / TIMELINE (Comic Strip Panels) ==================== */}
      <section
        id="schedule"
        className="bg-halftone-yellow relative overflow-hidden border-b-4 border-ink py-16 sm:py-20"
      >
        <ComicEffect
          name="snap"
          className="absolute left-4 top-4 z-10 hidden w-28 -rotate-6 md:block lg:w-36"
        />
        <ComicEffect
          name="bang"
          className="absolute bottom-4 right-4 z-10 hidden w-28 rotate-6 md:block lg:w-36"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 text-center">
            <span className="comic-border inline-block rounded bg-paper px-3 py-1 font-pixel text-[9px] uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
              1.5-DAY TIMELINE · COMIC STRIP
            </span>
            <h2 className="mt-3 font-display text-5xl uppercase tracking-wide text-ink sm:text-6xl">
              Symposium Schedule
            </h2>
            <p className="mx-auto mt-2 max-w-xl font-mono text-xs font-bold text-ink/80 sm:text-sm">
              Switch between Day 1 (Full Day) and Day 2 (Half Day) to plan your tracks
              without clashes.
            </p>
          </ScrollReveal>

          <ScrollReveal variant="pop" delay={100}>
            <Timeline />
          </ScrollReveal>
        </div>
      </section>

      {/* ==================== 6. SPONSORS & PARTNERS (Arcade / Pixel Board) ==================== */}
      <section
        id="sponsors"
        className="bg-arcade-board crt-scanlines relative overflow-hidden border-b-4 border-ink py-16 text-white sm:py-20"
      >
        <ComicEffect
          name="pow"
          className="absolute right-6 top-6 z-10 hidden w-28 rotate-12 md:block lg:w-36"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 text-center">
            <span className="inline-flex items-center gap-2 rounded border-2 border-popYellow bg-popYellow/15 px-3 py-1 font-pixel text-[9px] uppercase text-popYellow shadow-[3px_3px_0_#ffe600]">
              <span className="animate-blink-step inline-block h-2 w-2 bg-popYellow" />
              INSERT COIN · ARCADE BOARD
            </span>
            <h2 className="pixel-3d-text mt-3 font-display text-5xl uppercase tracking-wider text-white sm:text-6xl">
              Sponsors &amp; <span className="text-popYellow">Partners</span>
            </h2>
          </ScrollReveal>

          <div className="space-y-8">
            {sponsorTiers.map((tier, tierIdx) => (
              <ScrollReveal key={tier.tier} variant="up" delay={tierIdx * 100}>
                <div className="mb-3 flex items-center justify-center gap-2">
                  <span
                    className="rounded border-2 border-ink px-2.5 py-0.5 font-pixel text-[9px] font-bold text-ink"
                    style={{ backgroundColor: tier.accent }}
                  >
                    {tier.level}
                  </span>
                  <h3 className="font-mono text-sm font-bold uppercase tracking-widest text-slate-200">
                    {tier.tier}
                  </h3>
                </div>

                <div
                  className={`mx-auto grid gap-4 ${
                    tier.items.length === 1
                      ? 'max-w-md grid-cols-1'
                      : tier.items.length === 2
                      ? 'max-w-3xl sm:grid-cols-2'
                      : 'max-w-5xl sm:grid-cols-3'
                  }`}
                >
                  {tier.items.map((item, itemIdx) => (
                    <ScrollReveal
                      key={item.name}
                      variant="pop"
                      delay={tierIdx * 100 + itemIdx * 70}
                    >
                      <div
                        className="rounded-xl border-4 bg-[#1c1835] p-6 text-center transition-transform hover:-translate-y-1"
                        style={{
                          borderColor: tier.accent,
                          boxShadow: `6px 6px 0px ${tier.accent}`,
                        }}
                      >
                        <div className="font-display text-2xl tracking-wider text-white sm:text-3xl">
                          {item.name}
                        </div>
                        <div className="mt-1 font-mono text-xs text-slate-300">
                          {item.tag}
                        </div>
                      </div>
                    </ScrollReveal>
                  ))}
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 7. TEAM / COMMITTEE (Trading Card Deck) ==================== */}
      <section
        id="team"
        className="bg-halftone-cyan relative overflow-hidden border-b-4 border-ink py-16 sm:py-20"
      >
        <ComicEffect
          name="thwack"
          className="absolute right-6 top-4 z-10 hidden w-32 rotate-6 md:block lg:w-40"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ScrollReveal variant="up" className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="comic-border inline-block rounded bg-popYellow px-3 py-1 font-pixel text-[9px] uppercase text-ink shadow-[3px_3px_0_#0e0e0e]">
                COLLECTIBLE DECK · RGCET CSE
              </span>
              <h2 className="mt-3 font-display text-5xl uppercase tracking-wide text-ink sm:text-6xl">
                Team &amp; Committee
              </h2>
            </div>
            <p className="font-mono text-xs font-bold text-ink/75">
              Update placeholder names in <code className="rounded border border-ink bg-paper px-1">src/data/team.js</code>
            </p>
          </ScrollReveal>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {teamMembers.map((member, idx) => (
              <ScrollReveal key={member.cardNo} variant="pop" delay={idx * 70}>
                <article
                  className="comic-border-thick comic-shadow comic-press flex h-full flex-col justify-between rounded-2xl bg-paper p-4"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between font-pixel text-[8px] text-ink">
                      <span className="rounded bg-ink px-2 py-0.5 text-popYellow">
                        {member.cardNo}
                      </span>
                      <span className="uppercase">{member.group}</span>
                    </div>

                    {/* Avatar Emblem */}
                    <div
                      className="comic-border mb-4 flex h-24 items-center justify-center rounded-xl"
                      style={{ backgroundColor: member.accent }}
                    >
                      <span className="font-display text-5xl tracking-wider text-ink">
                        {member.initials}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl leading-none tracking-wide text-ink">
                      {member.name}
                    </h3>
                    <p className="mt-1 font-mono text-xs font-bold text-ink/75">
                      {member.role}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t-2 border-ink/20 pt-3">
                    <span className="rounded bg-ink px-2 py-0.5 font-mono text-[10px] font-bold text-popGreen">
                      {member.powerStat}
                    </span>
                    {member.phone && (
                      <a
                        href={`tel:${member.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-ink hover:text-popPink"
                      >
                        <Phone className="h-3 w-3" />
                        Call
                      </a>
                    )}
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 8. FAQ & CONTACT (Bold Newspaper Zine) ==================== */}
      <section id="faq" className="bg-zine-paper py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* FAQ Accordion */}
            <div className="lg:col-span-7">
              <ScrollReveal variant="left">
                <span className="comic-border inline-block rounded bg-ink px-3 py-1 font-pixel text-[9px] uppercase text-popYellow">
                  ZINE EDITION · Q&amp;A
                </span>
                <h2 className="mt-3 font-display text-5xl uppercase tracking-wide text-ink sm:text-6xl">
                  Frequently Asked Questions
                </h2>
              </ScrollReveal>

              <div className="mt-6 space-y-3">
                {faqs.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <ScrollReveal
                      key={item.q}
                      variant="up"
                      delay={idx * 55}
                      className="comic-border-thick comic-shadow-sm overflow-hidden rounded-xl bg-paper"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-bold text-ink hover:bg-cream"
                        aria-expanded={isOpen}
                      >
                        <span className="text-sm sm:text-base">{item.q}</span>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t-2 border-ink bg-cream px-5 py-4 text-sm leading-relaxed text-ink/90">
                          {item.a}
                        </div>
                      )}
                    </ScrollReveal>
                  );
                })}
              </div>
            </div>

            {/* Contact Box */}
            <ScrollReveal variant="right" delay={120} className="relative lg:col-span-5">
              <ComicEffect
                name="snap"
                className="animate-float-slow absolute -right-4 -top-10 z-20 hidden w-28 rotate-12 sm:block lg:w-32"
              />
              <div className="comic-border-thick comic-shadow-lg rounded-2xl bg-popYellow p-6 sm:p-8">
                <span className="comic-border inline-block rounded bg-paper px-2.5 py-0.5 font-pixel text-[8px] uppercase text-ink">
                  REACH THE CREW
                </span>
                <h3 className="mt-3 font-display text-4xl uppercase leading-none text-ink">
                  Need Help? Drop a Signal!
                </h3>
                <p className="mt-2 font-mono text-xs font-bold leading-relaxed text-ink/85">
                  Questions about team sizes, travel, rules, or sponsorship slots? Hit us
                  up on Instagram or email.
                </p>

                <div className="mt-6 space-y-3">
                  <a
                    href={REGISTRATION_META.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="comic-border comic-shadow-sm comic-press flex items-center gap-3 rounded-xl bg-popPink px-4 py-3 font-mono text-xs font-bold text-white"
                  >
                    <Instagram className="h-5 w-5" />
                    <span>{REGISTRATION_META.instagramHandle}</span>
                  </a>

                  <a
                    href={`mailto:${REGISTRATION_META.email}`}
                    className="comic-border comic-shadow-sm comic-press flex items-center gap-3 rounded-xl bg-paper px-4 py-3 font-mono text-xs font-bold text-ink"
                  >
                    <Mail className="h-5 w-5 text-ink" />
                    <span>{REGISTRATION_META.email}</span>
                  </a>

                  <a
                    href={REGISTRATION_META.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="comic-border comic-shadow-sm comic-press flex items-start gap-3 rounded-xl bg-popCyan px-4 py-3 font-mono text-xs font-bold text-ink"
                  >
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0" />
                    <span>
                      {REGISTRATION_META.collegeName}
                      <span className="block font-normal">
                        {REGISTRATION_META.location}
                      </span>
                    </span>
                  </a>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </main>
  );
}
