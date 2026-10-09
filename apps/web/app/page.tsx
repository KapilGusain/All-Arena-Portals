'use client';

import { useState, useMemo, useEffect } from 'react';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';
import { IoMdFootball } from 'react-icons/io';
import { IoNotificationsCircle } from 'react-icons/io5';
import { FaObjectGroup } from 'react-icons/fa';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSith } from '@fortawesome/free-brands-svg-icons';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass';
import { useAuth } from '@/lib/auth-context';
import AuthModal from '@/components/ui/AuthModal';

const ALL = 'All';
const SURFACES = [ALL, 'Artificial Turf', 'Natural Grass', 'Hybrid', 'Synthetic'];
const SIZES = [ALL, '5-a-side', '7-a-side', '11-a-side'];

interface TurfFromDB {
  id: string;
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
    <div className="bg-elevated border border-border rounded-2xl overflow-hidden animate-pulse">
      <div className="h-44 bg-border/40" />
      <div className="p-4 space-y-2.5">
        <div className="h-4 bg-border/50 rounded w-2/3" />
        <div className="h-3 bg-border/30 rounded w-1/2" />
        <div className="h-3 bg-border/30 rounded w-1/3" />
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
    const unique = [...new Set(turfs.map((t) => t.city))].sort();
    return unique;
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

  const featuredTurfs = turfs.filter((t) => t.featured);

  return (
    <>
      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-40 bg-[#0d0f14d9] backdrop-blur-lg border-b border-border py-3 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 rounded-[10px] bg-linear-to-br from-accent to-[#00BFA5] flex items-center justify-center text-[25px] font-black text-black font-display shrink-0">
            <FaObjectGroup />
          </div>
          <div>
            <div className="font-display font-extrabold text-lg leading-none">TURF</div>
            <div className="text-[11px] text-text-secondary leading-normal">Book sports grounds</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-elevated border border-border/80 rounded-full py-1 px-3">
                <span className="w-5 h-5 rounded-full bg-accent/20 text-accent font-bold text-[11px] flex items-center justify-center">
                  {user.name ? user.name[0].toUpperCase() : 'U'}
                </span>
                <span className="text-xs font-semibold text-gray-200 max-w-[80px] truncate">
                  {user.name.split(' ')[0]}
                </span>
              </div>
              <button
                onClick={logout}
                className="px-2.5 py-1 rounded-full text-xs font-semibold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all duration-200 cursor-pointer"
                title="Logout"
              >
                Logout 🚪
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <a
                href="/login"
                className="bg-elevated border border-border text-text-secondary hover:text-white text-xs font-semibold py-1.5 px-3 rounded-full transition-all duration-200"
              >
                Sign In
              </a>
              <a
                href="/register"
                className="bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-black text-xs font-bold py-1.5 px-3 rounded-full transition-all duration-200"
              >
                Register
              </a>
            </div>
          )}
        </div>
      </header>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      <main className="pb-24">
        {/* ── Modern Hero Section ── */}
        {/* <section className="relative pt-8 px-4 pb-10 bg-linear-to-b from-[rgba(0,230,118,0.08)] via-[rgba(124,77,255,0.03)] to-transparent overflow-hidden animate-fade-in-up border-b border-border/40">
          
          <div aria-hidden="true" className="absolute -top-20 -right-20 w-72 h-72 bg-[radial-gradient(circle,rgba(0,230,118,0.18)_0%,transparent_70%)] pointer-events-none" />
          <div aria-hidden="true" className="absolute top-1/2 -left-20 w-60 h-60 bg-[radial-gradient(circle,rgba(124,77,255,0.12)_0%,transparent_70%)] pointer-events-none" />

          <div className="inline-flex items-center gap-2 bg-accent/10 border border-accent/30 rounded-full py-1.5 px-3.5 mb-4 text-xs font-bold text-accent">
            <span className="w-2 h-2 rounded-full bg-accent animate-ping" />
            <span>⚡ REAL-TIME SLOT BOOKING</span>
          </div>

          <h1 className="font-display text-3xl md:text-5xl font-black leading-[1.15] mb-3 text-text-primary tracking-tight">
            Find &amp; Book Premier{' '}
            <span className="bg-linear-to-r from-accent via-[#00BFA5] to-[#7C4DFF] bg-clip-text text-transparent">
              Sports Turfs
            </span>{' '}
            Near You <IoMdFootball className="inline text-accent ml-1" />
          </h1>

          <p className="text-sm md:text-base text-text-secondary mb-6 max-w-xl leading-relaxed">
            Instant confirmation &amp; real-time slot locking across {loading ? '...' : `${turfs.length}+`} verified sports grounds in India. Zero double bookings.
          </p>

          <div className="flex items-center gap-3 flex-wrap mb-8">
            <a
              href="/search"
              className="inline-flex items-center justify-center gap-2 bg-accent text-black font-display font-black text-sm py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px no-underline"
            >
              🔍 Search Grounds →
            </a>
            <a
              href="#all-turfs"
              className="inline-flex items-center justify-center gap-2 bg-elevated border border-border text-text-primary font-display font-bold text-sm py-3.5 px-6 rounded-full cursor-pointer transition-all duration-200 hover:border-accent hover:text-accent no-underline"
            >
              🏟️ Explore All Turfs
            </a>
          </div>

          <div className="grid grid-cols-3 gap-2 md:gap-4 max-w-2xl">
            <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
              <div className="text-xl mb-1">⚡</div>
              <div className="font-bold text-xs text-text-primary">Instant Booking</div>
              <div className="text-[10px] text-text-secondary mt-0.5">Auto-Confirmed</div>
            </div>
            <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
              <div className="text-xl mb-1">🔒</div>
              <div className="font-bold text-xs text-text-primary">Conflict Lock</div>
              <div className="text-[10px] text-text-secondary mt-0.5">Single Booking</div>
            </div>
            <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
              <div className="text-xl mb-1">📍</div>
              <div className="font-bold text-xs text-text-primary">Map GPS</div>
              <div className="text-[10px] text-text-secondary mt-0.5">Direct Navigation</div>
            </div>
          </div>
        </section> */}

        {/* ── Modern Hero Section ── */}
        <section className="relative pt-10 px-4 pb-10 md:pt-14 md:pb-14 bg-linear-to-b from-[rgba(0,230,118,0.08)] via-[rgba(124,77,255,0.03)] to-transparent overflow-hidden animate-fade-in-up border-b border-border/40">
          {/* Subtle Glow Background Accents */}
          <div aria-hidden="true" className="absolute -top-20 -right-20 w-72 h-72 bg-[radial-gradient(circle,rgba(0,230,118,0.18)_0%,transparent_70%)] pointer-events-none" />
          <div aria-hidden="true" className="absolute top-1/2 -left-20 w-60 h-60 bg-[radial-gradient(circle,rgba(124,77,255,0.12)_0%,transparent_70%)] pointer-events-none" />

          <div className="relative max-w-4xl mx-auto">
            {/* Live Pill */}
            <div className="inline-flex items-center gap-2 bg-accent/10 border border-accent/30 rounded-full py-1.5 px-3.5 mb-4 text-xs font-bold text-accent">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-accent opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              Live slot availability
            </div>

            <h1 className="font-display text-4xl md:text-6xl font-black leading-[1.1] mb-3 text-text-primary tracking-tight">
              Find &amp; book the best{' '}
              <span className="bg-linear-to-r from-accent via-[#00BFA5] to-[#7C4DFF] bg-clip-text text-transparent">
                sports Arenas
              </span>{' '}
              near you <IoMdFootball className="inline text-accent ml-1" />
            </h1>

            <p className="text-sm md:text-base text-text-secondary mb-7 max-w-xl leading-relaxed">
              Compare grounds, pick your hour and get confirmed instantly. Every slot is locked while you book, so there are no double bookings.
            </p>

            {/* Search Card */}
            <form
              action="/search"
              method="get"
              className="flex flex-col sm:flex-row sm:items-center gap-2 bg-elevated/60 backdrop-blur-md border border-border/60 rounded-2xl p-2 shadow-[0_8px_32px_rgba(0,0,0,0.25)]"
            >
              <label className="flex flex-1 items-center gap-2 rounded-xl border border-border/60 bg-elevated/10 px-3 transition-colors duration-200 hover:border-border focus-within:bg-elevated/10 focus-within:ring-2 focus-within:ring-accent/35">
                <span aria-hidden="true" className="text-base leading-none">📍</span>
                <span className="sr-only">Area or name</span>
                <input
                  type="text"
                  name="q"
                  placeholder="Search by area or name"
                  className="w-full border-none bg-elevated/60 p-2.5 text-sm text-text-primary outline-none placeholder:text-text-muted autofill:bg-transparent"
                />
              </label>

              <label className="flex items-center gap-2 rounded-xl px-3 py-2.5 sm:w-44 sm:border-l sm:border-border/60 focus-within:bg-white/5">
                <span aria-hidden="true">🏟️</span>
                <span className="sr-only">Sport</span>
                <select
                  name="sport"
                  defaultValue=""
                  className="w-full bg-transparent border-none outline-none text-sm text-text-primary cursor-pointer"
                >
                  <option value="" className="bg-elevated">All sports</option>
                  <option value="football" className="bg-elevated">Football</option>
                  <option value="cricket" className="bg-elevated">Cricket</option>
                  <option value="pickleball" className="bg-elevated">Pickleball</option>
                  <option value="badminton" className="bg-elevated">Badminton</option>
                </select>
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 bg-accent text-black font-display font-black text-sm py-3 px-6 rounded-xl border-none cursor-pointer transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                🔍 Search
              </button>
            </form>

            {/* Sport Quick Filters */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className="text-xs text-text-secondary mr-1">Popular:</span>
              {[
                { label: 'Football', emoji: '⚽' },
                { label: 'Cricket', emoji: '🏏' },
                { label: 'Pickleball', emoji: '🏓' },
                { label: 'Badminton', emoji: '🏸' },
              ].map((s) => (
                <a
                  key={s.label}
                  href={`/search?sport=${s.label.toLowerCase()}`}
                  className="inline-flex items-center gap-1.5 bg-elevated border border-border text-text-primary text-xs font-bold py-1.5 px-3.5 rounded-full no-underline transition-colors duration-200 hover:border-accent hover:text-accent"
                >
                  <span aria-hidden="true">{s.emoji}</span>
                  {s.label}
                </a>
              ))}
              <a href="#all-turfs" className="ml-auto text-xs font-bold text-accent no-underline hover:underline">
                Browse all turfs ↓
              </a>
            </div>

            {/* Stats Strip */}
            <div className="grid grid-cols-3 gap-2 md:gap-4 max-w-2xl mt-8">
              <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
                <div className="font-display font-black text-xl md:text-2xl text-accent">
                  {loading ? '…' : `${turfs.length}+`}
                </div>
                <div className="text-[11px] text-text-secondary mt-0.5">Verified turfs</div>
              </div>
              <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
                <div className="font-display font-black text-xl md:text-2xl text-accent">⚡ Instant</div>
                <div className="text-[11px] text-text-secondary mt-0.5">Auto-confirmed</div>
              </div>
              <div className="bg-elevated/60 backdrop-blur-md border border-border/60 rounded-xl p-3 text-center">
                <div className="font-display font-black text-xl md:text-2xl text-accent">🔒 Zero</div>
                <div className="text-[11px] text-text-secondary mt-0.5">Double bookings</div>
              </div>
            </div>
          </div>
        </section>

        {!loading && !query && cityFilter === ALL && featuredTurfs.length > 0 && (
          <section className="my-7">
            <div className="px-4 flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-text-primary">
                <FontAwesomeIcon icon={faSith} className="text-yellow-200" /> Featured Turfs
              </h2>
              <span className="text-xs text-text-secondary">Top picks</span>
            </div>
            <div className="flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
              {featuredTurfs.map((turf, i) => (
                <div key={turf.id} className="shrink-0 w-65">
                  <TurfCard turf={turf} delay={i} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Surface + Size + Sort Filters ── */}
        <section className="mb-4">
          <div className="flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
            {SURFACES.map((s) => {
              const isActive = surfaceFilter === s;
              return (
                <button
                  key={s}
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${isActive
                      ? 'border-accent text-accent bg-accent-subtle'
                      : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'
                    }`}
                  onClick={() => setSurfaceFilter(s)}
                  aria-pressed={isActive}
                >
                  {s === ALL ? 'All Surfaces' : s}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto px-4 pt-2 [scrollbar-none] [&::-webkit-scrollbar]:hidden">
            {SIZES.map((sz) => {
              const isActive = sizeFilter === sz;
              return (
                <button
                  key={sz}
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${isActive
                      ? 'border-accent text-accent bg-accent-subtle'
                      : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'
                    }`}
                  onClick={() => setSizeFilter(sz)}
                  aria-pressed={isActive}
                >
                  {sz === ALL ? 'All Sizes' : sz}
                </button>
              );
            })}
            <div className="w-px h-5 bg-border shrink-0" />
            {(['rating', 'price_asc', 'price_desc'] as const).map((s) => (
              <button
                key={s}
                className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${sortBy === s
                    ? 'border-accent text-accent bg-accent-subtle'
                    : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'
                  }`}
                onClick={() => setSortBy(s)}
              >
                {s === 'rating' ? '⭐ Top Rated' : s === 'price_asc' ? '💰 Low Price' : '👑 Premium'}
              </button>
            ))}
          </div>
        </section>

        {/* ── Turfs Grid ── */}
        <section className="px-4 scroll-mt-20" id="all-turfs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-text-primary">
              {query || cityFilter !== ALL ? '🔍 Results' : '🏟️ All Turfs'}
            </h2>
            <span className="text-[13px] text-text-secondary">
              {loading ? '...' : `${filtered.length} found`}
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-secondary animate-fade-in">
              <span className="text-[48px] leading-none">🏜️</span>
              <div className="font-semibold text-text-secondary">No turfs found</div>
              <div className="text-[13px]">Try a different search or filter</div>
              <button
                className="flex items-center justify-center gap-1.5 bg-transparent text-text-secondary font-body font-medium text-sm py-2.5 px-4 rounded-full border border-border cursor-pointer transition-all duration-200 min-h-11 hover:border-accent hover:text-accent mt-2"
                onClick={() => {
                  setQuery('');
                  setCityFilter(ALL);
                  setSurfaceFilter(ALL);
                  setSizeFilter(ALL);
                }}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
              {filtered.map((turf, i) => (
                <TurfCard key={turf.id} turf={turf} delay={i} />
              ))}
            </div>
          )}
        </section>
      </main>

      <Navbar />
    </>
  );
}
