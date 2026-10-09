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
            <div className="text-[11px] text-text-muted leading-normal">Book sports grounds</div>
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
        {/* ── Hero ── */}
        <section className="relative pt-6 px-4 pb-8 bg-linear-to-b from-[rgba(0,230,118,0.04)] to-transparent overflow-hidden animate-fade-in-up before:content-[''] before:absolute before:-top-15 before:-right-15 before:w-50 before:h-50 before:bg-[radial-gradient(circle,rgba(0,230,118,0.12)_0%,transparent_70%)] before:pointer-events-none">
          <h1 className="font-display text-[28px] font-black leading-[1.15] mb-2 inline-flex items-center gap-1.5 whitespace-nowrap">
            Find &amp; Book{' '}
            <span className="bg-linear-to-br from-accent to-[#00BFA5] bg-clip-text text-transparent">
              Your Perfect
            </span>{' '}
            Turf <IoMdFootball />
          </h1>
          <p className="text-sm text-text-secondary mb-5">
            {loading ? '...' : `${turfs.length}+`} premium sports grounds across India. Real-time availability.
          </p>

          {/* Search */}
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-text-muted pointer-events-none" aria-hidden="true">
              <FontAwesomeIcon icon={faMagnifyingGlass} className="text-blue-200" />
            </span>
            <input
              id="search-turfs"
              className="w-full bg-elevated border border-border rounded-full py-3 pr-4 pl-11 text-sm text-text-primary outline-none transition-colors duration-200 focus:border-accent placeholder:text-text-muted"
              type="search"
              placeholder="Search by turf, location, sport…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search turfs"
            />
          </div>
        </section>

        {/* ── City Filter ── */}
        {!loading && cities.length > 0 && (
          <section className="mb-2">
            <div className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[ALL, ...cities].map((city) => {
                const isActive = cityFilter === city;
                return (
                  <button
                    key={city}
                    className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[12px] ${
                      isActive
                        ? 'border-accent text-accent bg-accent-subtle'
                        : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'
                    }`}
                    onClick={() => setCityFilter(city)}
                    aria-pressed={isActive}
                  >
                    {city === ALL ? '🌍 All Cities' : `📍 ${city}`}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Featured Section ── */}
        {!loading && !query && cityFilter === ALL && featuredTurfs.length > 0 && (
          <section className="mb-7">
            <div className="px-4 flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-text-primary">
                <FontAwesomeIcon icon={faSith} className="text-yellow-200" /> Featured Turfs
              </h2>
              <span className="text-xs text-text-muted">Top picks</span>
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
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${
                    isActive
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
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${
                    isActive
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
                className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${
                  sortBy === s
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
        <section className="px-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-text-primary">
              {query || cityFilter !== ALL ? '🔍 Results' : '🏟️ All Turfs'}
            </h2>
            <span className="text-[13px] text-text-muted">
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
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-muted animate-fade-in">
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
