'use client';

import Link from 'next/link';
import { ArrowRightIcon, SearchIcon } from '@/components/ui/Icons';

type SportKey = 'football' | 'cricket' | 'pickleball';

interface SportConfig {
  key: SportKey;
  label: string;
  blurb: string;
  accent: string;
  tint: string;
  delay: string;
}

const SPORTS: SportConfig[] = [
  { key: 'football', label: 'Football', blurb: '5v5, 7v7 & 9v9 turfs', accent: '#FF5A5F', tint: 'rgba(255, 90, 95, 0.10)', delay: '0s' },
  { key: 'cricket', label: 'Cricket', blurb: 'Box cricket & nets', accent: '#4CC38A', tint: 'rgba(76, 195, 138, 0.10)', delay: '-0.9s' },
  { key: 'pickleball', label: 'Pickleball', blurb: 'Fast-growing courts', accent: '#E5B84B', tint: 'rgba(229, 184, 75, 0.10)', delay: '-1.8s' },
];

// Replace with your real policies / numbers.
const TRUST_POINTS = ['Instant confirmation', 'Hourly slots', 'Easy rescheduling'];

const LINE = 'rgba(237,237,237,0.32)';
const LINE_SOFT = 'rgba(237,237,237,0.2)';

function MiniCourt({ sport, accent }: { sport: SportKey; accent: string }) {
  const common = { viewBox: '0 0 520 320', className: 'w-full h-full block', fill: 'none' } as const;

  if (sport === 'football') {
    return (
      <svg {...common}>
        <polygon points="82,42 438,42 478,278 42,278" stroke={LINE} strokeWidth="2" className="pitch-line-draw" />
        <line x1="260" y1="42" x2="260" y2="278" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
        <ellipse cx="260" cy="158" rx="44" ry="32" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
        <polygon points="71,102 128,102 118,214 53,214" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
        <polygon points="392,102 449,102 467,214 402,214" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
        <path d="M 118 196 Q 198 106 294 142 T 414 156" stroke={accent} strokeWidth="3" strokeLinecap="round" className="hero-pass-arc" />
        <circle cx="414" cy="156" r="5" fill={accent} />
      </svg>
    );
  }

  if (sport === 'cricket') {
    return (
      <svg {...common}>
        <ellipse cx="260" cy="160" rx="208" ry="124" stroke={LINE} strokeWidth="2" className="pitch-line-draw" />
        <ellipse cx="260" cy="160" rx="126" ry="74" stroke={LINE_SOFT} strokeWidth="1.5" strokeDasharray="6 6" className="pitch-line-draw" />
        <rect x="206" y="142" width="108" height="36" rx="2" fill="rgba(229,184,75,0.08)" stroke={LINE} strokeWidth="1.5" className="pitch-line-draw" />
        <circle cx="214" cy="160" r="3" fill={accent} />
        <circle cx="306" cy="160" r="3" fill={accent} />
        <path d="M 220 160 Q 305 78 424 114" stroke={accent} strokeWidth="3" strokeLinecap="round" className="hero-pass-arc" />
        <circle cx="424" cy="114" r="5" fill={accent} />
      </svg>
    );
  }

  // Pickleball: doubles court, net in the middle, kitchens either side
  return (
    <svg {...common}>
      <polygon points="88,46 432,46 472,274 48,274" stroke={LINE} strokeWidth="2" className="pitch-line-draw" />
      <rect x="198" y="46" width="124" height="228" fill={accent} opacity="0.05" />
      <line x1="260" y1="42" x2="260" y2="278" stroke={accent} strokeOpacity="0.75" strokeWidth="2.5" className="pitch-line-draw" />
      <line x1="207" y1="46" x2="196" y2="274" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
      <line x1="313" y1="46" x2="324" y2="274" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
      <line x1="62" y1="160" x2="198" y2="160" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
      <line x1="322" y1="160" x2="458" y2="160" stroke={LINE_SOFT} strokeWidth="1.5" className="pitch-line-draw" />
      <path d="M 120 214 Q 260 70 400 118" stroke={accent} strokeWidth="3" strokeLinecap="round" className="hero-pass-arc" />
      <circle cx="120" cy="214" r="3.5" fill="#EDEDED" />
      <circle cx="400" cy="118" r="5" fill={accent} />
    </svg>
  );
}

function SportTile({ sport }: { sport: SportConfig }) {
  return (
    <Link
      href={`/search?sport=${sport.key}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card/70 no-underline transition-[transform,border-color] duration-200 hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
      style={{ ['--tile-accent' as string]: sport.accent }}
    >
      {/* Per-sport glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(ellipse at 50% 0%, ${sport.tint}, transparent 70%)` }}
      />
      <div className="relative h-28 sm:h-32 w-full p-2" style={{ animationDelay: sport.delay }}>
        <MiniCourt sport={sport.key} accent={sport.accent} />
      </div>
      <div className="relative flex items-center justify-between gap-2 border-t border-border px-3.5 py-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-text-primary">{sport.label}</div>
          <div className="truncate text-xs text-text-muted">{sport.blurb}</div>
        </div>
        <span
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary transition-colors duration-150 group-hover:text-text-primary"
          style={{ borderColor: 'var(--tile-accent)' }}
        >
          <ArrowRightIcon className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function MoreSportsTile() {
  return (
    <Link
      href="/search"
      className="group relative flex min-h-40 flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border border-dashed border-border bg-card/40 px-4 py-6 text-center no-underline transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-card/70 focus-visible:-translate-y-0.5"
    >
      <div className="flex -space-x-1.5" aria-hidden="true">
        {['#FF5A5F', '#4CC38A', '#E5B84B'].map((c) => (
          <span key={c} className="h-3 w-3 rounded-full border border-surface" style={{ background: c }} />
        ))}
      </div>
      <div>
        <div className="text-sm font-semibold text-text-primary">More sports</div>
        <div className="text-xs text-text-muted">Basketball, pool &amp; more</div>
      </div>
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent group-hover:text-[#FF6E73]">
        Browse all
        <ArrowRightIcon className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export default function AnimatedArenaHero() {
  return (
    <section className="relative w-full overflow-hidden rounded-2xl border border-border bg-surface">
      {/* Floodlight cones */}
      <div
        className="hero-floodlight pointer-events-none absolute -top-24 left-1/4 h-96 w-72 opacity-50"
        style={{
          background:
            'conic-gradient(from 165deg at 50% 0%, rgba(237,237,237,0.11) 0deg, rgba(76,195,138,0.08) 26deg, transparent 54deg)',
        }}
      />
      <div
        className="hero-floodlight pointer-events-none absolute -top-24 right-1/4 h-96 w-72 opacity-45"
        style={{
          animationDelay: '-4.5s',
          background:
            'conic-gradient(from 165deg at 50% 0%, rgba(255,90,95,0.09) 0deg, rgba(237,237,237,0.06) 26deg, transparent 54deg)',
        }}
      />
      {/* Edge vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(17,19,18,0.65) 100%)' }}
      />

      <div className="relative z-10 px-5 pb-6 pt-10 sm:px-10 sm:pt-14">
        {/* Copy */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1 text-xs font-medium text-text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4CC38A]" />
            Live slot availability — Book in seconds
          </span>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-text-primary sm:text-5xl">
            Your Game. <span className="text-accent">Your Arena</span>
          </h1>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-text-primary sm:text-5xl">
            Any Sports. <span className="text-accent">Anytime</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-text-muted">
            Book verified Sports Arenas.<br/> No calls, no back and forth. Find a venue near you, pick a slot and lock it in.
          </p>
        </div>

        {/* Actions*/}
        <div
          className="hero-enter mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row"
          style={{ animationDelay: '140ms' }}
        >
          <a
            href="#all-turfs"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-accent text-[#111312] font-display font-semibold text-sm hover:bg-[#FF6E73] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] no-underline"
          >
            Browse Arena's
            <ArrowRightIcon className="w-4 h-4" />
          </a>
          <Link
            href="/search"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-elevated border border-border text-text-primary font-medium text-sm hover:border-white/20 no-underline"
          >
            <SearchIcon className="w-4 h-4 text-text-secondary" />
            Search by location
          </Link>
        </div>

        {/* Trust row */}
        <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-text-secondary">
          {TRUST_POINTS.map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#4CC38A]" />
              {t}
            </li>
          ))}
        </ul>

        {/* Sports: football, cricket, pickleball + more */}
        {/* <div className="mt-9 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {SPORTS.map((s) => (
            <SportTile key={s.key} sport={s} />
          ))}
          <MoreSportsTile />
        </div> */}
      </div>
    </section>
  );
}