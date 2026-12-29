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
    <header className="sticky top-0 z-50 px-3 pt-2.5 sm:px-6 sm:pt-3">
      <div className="stage-nav-bar mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-5">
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
            className="h-9 w-9 transition-transform duration-200 group-hover:rotate-12 sm:h-10 sm:w-10"
          />
          <div className="leading-none">
            <span
              className="block font-rubik text-xl font-extrabold italic uppercase tracking-tight text-white sm:text-2xl"
              style={{ textShadow: 'var(--stage-link-shadow)' }}
            >
              COMFIESTA
            </span>
            <span className="block font-pixel text-[7px] text-stageYellow sm:text-[8px]">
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
              className="stage-nav-link px-3.5 py-1.5 text-sm"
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
            className="stage-pill-btn hidden px-4 py-2 text-xs sm:inline-flex"
          >
            <Zap className="h-3.5 w-3.5 fill-stageYellow text-stageYellow" />
            Register
          </button>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="comic-border inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-black lg:hidden"
            aria-label="Toggle Menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {open && (
        <div className="stage-panel mx-auto mt-2 max-w-7xl rounded-2xl px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-2.5">
            {navLinks.map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => handleNavClick(item.target)}
                className="comic-border rounded-xl bg-stageYellow px-3 py-2.5 text-left font-rubik text-xs font-extrabold uppercase text-black transition-colors hover:bg-stagePeach"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleNavClick('technical')}
            className="stage-pill-btn mt-3 flex w-full py-3 text-sm"
          >
            <Zap className="h-4 w-4 fill-stageYellow text-stageYellow" />
            Explore &amp; Register
          </button>
        </div>
      )}
    </header>
  );
}
