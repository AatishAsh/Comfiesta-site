import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Zap } from 'lucide-react';

const navLinks = [
  { label: 'About', target: 'about' },
  { label: 'Events', target: 'technical' },
  { label: 'Schedule', target: 'schedule' },
  { label: 'Sponsors', target: 'sponsors' },
  { label: 'Team', target: 'team' },
  { label: 'FAQ', target: 'faq' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavClick = (target) => {
    setOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 border-b-4 border-ink bg-popYellow">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="group flex items-center gap-2.5"
          aria-label="Comfiesta 2026 Home"
        >
          <img
            src="./assets/logos/comfiesta-badge.svg"
            alt="Comfiesta 2026 Badge"
            className="h-10 w-10 transition-transform duration-200 group-hover:rotate-12"
          />
          <div className="leading-none">
            <span className="block font-display text-2xl tracking-wider text-ink sm:text-3xl">
              COMFIESTA
            </span>
            <span className="block font-pixel text-[8px] text-ink">
              2026 · RGCET CSE
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => handleNavClick(item.target)}
              className="rounded-md px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wide text-ink transition-all hover:bg-ink hover:text-popYellow"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* CTA + Mobile Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavClick('technical')}
            className="comic-border comic-shadow-sm comic-press hidden items-center gap-1.5 rounded-md bg-popPink px-4 py-2 font-mono text-xs font-bold uppercase text-white sm:inline-flex"
          >
            <Zap className="h-3.5 w-3.5 fill-popYellow text-popYellow" />
            Register
          </button>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="comic-border comic-shadow-sm inline-flex h-10 w-10 items-center justify-center rounded-md bg-paper text-ink lg:hidden"
            aria-label="Toggle Menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {open && (
        <div className="border-t-4 border-ink bg-paper px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-2.5">
            {navLinks.map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => handleNavClick(item.target)}
                className="comic-border comic-shadow-sm rounded-md bg-cream px-3 py-2.5 text-left font-mono text-xs font-bold uppercase text-ink active:translate-x-[2px] active:translate-y-[2px]"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleNavClick('technical')}
            className="comic-border comic-shadow-sm mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-popPink px-4 py-3 font-mono text-sm font-bold uppercase text-white"
          >
            <Zap className="h-4 w-4 fill-popYellow text-popYellow" />
            Explore &amp; Register
          </button>
        </div>
      )}
    </header>
  );
}
