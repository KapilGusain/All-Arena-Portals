'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { FaObjectGroup } from 'react-icons/fa';
import {
  ArrowRightIcon,
  LogOutIcon,
  SearchIcon,
} from '@/components/ui/Icons';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';
import AnimatedPitchHero from '@/components/ui/AnimatedPitchHero';
import { useAuth } from '@/lib/auth-context';
import AuthModal from '@/components/ui/AuthModal';
import HelpSupportButton from '@/components/ui/HelpSupportButton';
import Footer from '@/components/ui/Footer';

const ALL = 'All';
const SURFACES = [ALL, 'Artificial Turf', 'Natural Grass', 'Hybrid', 'Synthetic'];
const SIZES = [ALL, '5-a-side', '7-a-side', '11-a-side'];

interface TurfFromDB {
  id: string;
  slug?: string | null;
  name: string;
  tagline?: string | null;
  location: string;
  city: string;
  mapUrl?: string | null;
  rating: number;
  reviewCount: number;
  pricePerHour: number;
  surface: string;
  size: string;
  dimensions?: string | null;
  capacity?: string | null;
  images: string[];
  amenities: { icon: string; label: string }[];
  sports: string[];
  description?: string | null;
  featured: boolean;
  badge?: string | null;
  openHour: number;
  closeHour: number;
}

function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="h-44 skeleton rounded-none" />
      <div className="p-4 space-y-3">
        <div className="h-4 skeleton w-2/3" />
        <div className="h-3 skeleton w-1/2" />
        <div className="flex gap-2 pt-1">
          <div className="h-6 skeleton w-20" />
          <div className="h-6 skeleton w-16" />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { user, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [turfs, setTurfs] = useState<TurfFromDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState(ALL);
  const [surfaceFilter, setSurfaceFilter] = useState(ALL);
  const [sizeFilter, setSizeFilter] = useState(ALL);
  const [sortBy, setSortBy] = useState<'rating' | 'price_asc' | 'price_desc'>('rating');

  useEffect(() => {
    fetch('/api/turfs')
      .then((r) => r.json())
      .then((d) => {
        setTurfs(d.turfs ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const cities = useMemo(() => {
    return [...new Set(turfs.map((t) => t.city).filter(Boolean))].sort();
  }, [turfs]);

  const filtered = useMemo(() => {
    let list = [...turfs];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.location.toLowerCase().includes(q) ||
          t.city.toLowerCase().includes(q) ||
          t.sports.some((s) => s.toLowerCase().includes(q))
      );
    }
    if (cityFilter !== ALL) list = list.filter((t) => t.city === cityFilter);
    if (surfaceFilter !== ALL) list = list.filter((t) => t.surface === surfaceFilter);
    if (sizeFilter !== ALL) list = list.filter((t) => t.size === sizeFilter);

    if (sortBy === 'rating') list.sort((a, b) => b.rating - a.rating);
    else if (sortBy === 'price_asc') list.sort((a, b) => a.pricePerHour - b.pricePerHour);
    else list.sort((a, b) => b.pricePerHour - a.pricePerHour);

    return list;
  }, [turfs, query, cityFilter, surfaceFilter, sizeFilter, sortBy]);

  const featuredTurfs = useMemo(() => turfs.filter((t) => t.featured), [turfs]);

  return (
    <>
      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-40 h-16 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <Link href="/" className="flex items-center gap-2.5 no-underline shrink-0">
            <div className="w-10 h-10 rounded-lg bg-elevated border border-border text-purple flex items-center justify-center shrink-0">
              <FaObjectGroup size='30'/>
            </div>
            <span className="font-display font-semibold  tracking-[-0.01em] text-text-primary leading-none">
              AllArena
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <HelpSupportButton compact />
            {user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 bg-elevated border border-border rounded-lg h-8 px-2.5">
                  <span className="w-5 h-5 rounded-md bg-accent-subtle text-accent font-medium text-xs flex items-center justify-center">
                    {user.name ? user.name[0].toUpperCase() : 'U'}
                  </span>
                  <span className="text-xs font-medium text-text-primary max-w-24 truncate">
                    {user.name.split(' ')[0]}
                  </span>
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium border border-border bg-transparent text-text-secondary hover:text-text-primary hover:bg-elevated cursor-pointer"
                  title="Sign out"
                >
                  <LogOutIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="text-xs font-medium text-text-secondary hover:text-text-primary bg-transparent border-none py-1.5 px-1 cursor-pointer"
                >
                  Sign in
                </button>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center h-8 px-3.5 rounded-lg bg-elevated border border-border text-text-primary hover:border-white/20 text-xs font-medium no-underline"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      <main className="pb-4">
        {/* ── Hero Section ── */}
        <section className="border-b border-border" aria-label="Overview">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 md:pt-14 md:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-12 items-center">
              <div className="space-y-6">
                <div className="space-y-4">
                  <h1 className="hero-enter font-display font-medium leading-[1.04] tracking-[-0.03em] text-text-primary text-[clamp(2.25rem,5vw,3.75rem)]">
                    Book  verified <br/>Sports  Arena's 
                  </h1>

                  <p
                    className="hero-enter md:text-l text-text-secondary max-w-xl leading-relaxed"
                    style={{ animationDelay: '70ms' }}
                  >
                    Compare pitch size, surface type, and hourly rates with real-time slot availability.
                  </p>
                </div>

                {/* Primary + Secondary actions */}
                <div
                  className="hero-enter flex flex-col sm:flex-row gap-3 pt-1"
                  style={{ animationDelay: '140ms' }}
                >
                  <a
                    href="#all-turfs"
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-accent text-[#111312] font-display font-semibold text-sm hover:bg-[#FF6E73] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] no-underline"
                  >
                    Browse turfs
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
              </div>

              <div className="hero-enter" style={{ animationDelay: '100ms' }}>
                <AnimatedPitchHero />
              </div>
            </div>
          </div>
        </section>

        {/* ── Featured Turfs ── */}
        {!loading && !query && cityFilter === ALL && featuredTurfs.length > 0 && (
          <section className="border-b border-border">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
              <div className="flex items-baseline justify-between mb-5">
                <h2 className="font-display text-xl font-medium text-text-primary">
                  Featured turfs
                </h2>
                <span className="text-xs font-mono text-text-muted tabular-nums">
                  {featuredTurfs.length} selected
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredTurfs.slice(0, 3).map((turf, i) => (
                  <TurfCard key={turf.id} turf={turf} delay={i} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Filters & Listings ── */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 scroll-mt-20" id="all-turfs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-xl font-medium text-text-primary">
                {query || cityFilter !== ALL ? 'Matching turfs' : 'All turfs'}
              </h2>
              <span className="text-xs font-mono text-text-muted tabular-nums">
                {loading ? '…' : `${filtered.length} grounds`}
              </span>
            </div>

            {/* Search & City filter */}
            <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
              <div className="relative flex-1 sm:w-64">
                <SearchIcon className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ground, area, or sport"
                  aria-label="Search grounds"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
                />
              </div>
              {cities.length > 1 && (
                <select
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  aria-label="Filter by city"
                  className="h-9 px-3 rounded-lg bg-surface border border-border text-xs text-text-primary focus:outline-none focus:border-accent/60 cursor-pointer"
                >
                  <option value={ALL}>All cities</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Surface + Size + Sort controls */}
          <div className="space-y-2 mb-6">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
              {SURFACES.map((s) => {
                const isActive = surfaceFilter === s;
                return (
                  <button
                    key={s}
                    type="button"
                    className={`shrink-0 h-9 px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-accent/50 bg-accent-subtle text-text-primary'
                        : 'border-border bg-surface text-text-secondary hover:text-text-primary hover:border-white/16'
                    }`}
                    onClick={() => setSurfaceFilter(s)}
                    aria-pressed={isActive}
                  >
                    {s === ALL ? 'All surfaces' : s}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
              {SIZES.map((sz) => {
                const isActive = sizeFilter === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    className={`shrink-0 h-9 px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-accent/50 bg-accent-subtle text-text-primary'
                        : 'border-border bg-surface text-text-secondary hover:text-text-primary hover:border-white/16'
                    }`}
                    onClick={() => setSizeFilter(sz)}
                    aria-pressed={isActive}
                  >
                    {sz === ALL ? 'All sizes' : sz}
                  </button>
                );
              })}

              <div className="w-px h-5 bg-border shrink-0 mx-1" aria-hidden="true" />

              {(
                [
                  { id: 'rating', label: 'Top rated' },
                  { id: 'price_asc', label: 'Price: low to high' },
                  { id: 'price_desc', label: 'Price: high to low' },
                ] as const
              ).map((opt) => {
                const isActive = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`shrink-0 h-9 px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-accent/50 bg-accent-subtle text-text-primary'
                        : 'border-border bg-surface text-text-secondary hover:text-text-primary hover:border-white/16'
                    }`}
                    onClick={() => setSortBy(opt.id)}
                    aria-pressed={isActive}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center gap-3 bg-card border border-border rounded-xl">
              <SearchIcon className="w-6 h-6 text-text-muted" />
              <div className="font-display font-medium text-text-primary">
                No turfs match these filters
              </div>
              <div className="text-sm text-text-secondary">
                Reset your search, city, surface, or size selection to see all available grounds.
              </div>
              <button
                type="button"
                className="mt-2 h-10 px-4 rounded-lg bg-elevated border border-border text-text-primary text-xs font-medium hover:border-white/20 cursor-pointer"
                onClick={() => {
                  setQuery('');
                  setCityFilter(ALL);
                  setSurfaceFilter(ALL);
                  setSizeFilter(ALL);
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((turf, i) => (
                <TurfCard key={turf.id} turf={turf} delay={i} />
              ))}
            </div>
          )}
        </section>

        <Footer />
      </main>

      <Navbar />
    </>
  );
}
