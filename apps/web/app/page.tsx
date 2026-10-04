'use client';

import { useState, useMemo } from 'react';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';
import { TURFS, CITIES } from '@/lib/data/turfs';
import { IoMdFootball } from "react-icons/io";
import { IoNotificationsCircle } from "react-icons/io5";
import { FaObjectGroup } from "react-icons/fa";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSith } from "@fortawesome/free-brands-svg-icons";
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass';

const ALL = 'All';
const SURFACES = [ALL, 'Artificial Turf', 'Natural Grass', 'Hybrid', 'Synthetic'];
const SIZES = [ALL, '5-a-side', '7-a-side', '11-a-side'];

export default function HomePage() {
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState(ALL);
  const [surfaceFilter, setSurfaceFilter] = useState(ALL);
  const [sizeFilter, setSizeFilter] = useState(ALL);
  const [sortBy, setSortBy] = useState<'rating' | 'price_asc' | 'price_desc'>('rating');

  const filtered = useMemo(() => {
    let list = [...TURFS];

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
  }, [query, cityFilter, surfaceFilter, sizeFilter, sortBy]);

  const featuredTurfs = TURFS.filter((t) => t.featured);

  return (
    <>
    <a href='/testpage' className="font-display font-extrabold text-lg leading-none">
      TEST PAGE
    </a>
      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-40 bg-[#0d0f14d9] backdrop-blur-lg border-b border-border py-3 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 rounded-[10px] bg-linear-to-br from-accent to-[#00BFA5] flex items-center justify-center text-[25px] font-black text-black font-display shrink-0">
            <FaObjectGroup />
          </div>
          <div>
            <div className="font-display font-extrabold text-lg leading-none">
              TURF
            </div>
            <div className="text-[11px] text-text-muted leading-normal">
              Book sports grounds
            </div>
          </div>
        </div>
        <button
          aria-label="Notifications"
          className="bg-elevated border border-border rounded-md w-9.5 h-9.5 flex items-center justify-center cursor-pointer text-[36px] transition-colors hover:border-accent"
        >
          <IoNotificationsCircle />
        </button>
      </header>

      <main className="pb-24">
        {/* ── Hero ── */}
        <section className="relative pt-6 px-4 pb-8 bg-linear-to-b from-[rgba(0,230,118,0.04)] to-transparent overflow-hidden animate-fade-in-up before:content-[''] before:absolute before:-top-15 before:-right-15 before:w-50 before:h-50 before:bg-[radial-gradient(circle,rgba(0,230,118,0.12)_0%,transparent_70%)] before:pointer-events-none">
          <h1 className="font-display text-[28px] font-black leading-[1.15] mb-2 inline-flex items-center gap-1.5 whitespace-nowrap">
            Find & Book{' '}
            <span className="bg-linear-to-br from-accent to-[#00BFA5] bg-clip-text text-transparent">Your Perfect</span>{' '}
            Turf <IoMdFootball />
          </h1>
          <p className="text-sm text-text-secondary mb-5">
            {TURFS.length}+ premium sports grounds across India. Real-time availability.
          </p>

          {/* Search */}
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-text-muted pointer-events-none" aria-hidden="true"><FontAwesomeIcon icon={faMagnifyingGlass} className='text-blue-200'/></span>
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

        {/* ── Featured Section ── */}
        {!query && cityFilter === ALL && (
          <section className="mb-7">
            <div className="px-4 flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-text-primary"><FontAwesomeIcon icon={faSith} className='text-yellow-200'/> Featured Turfs</h2>
              <span className="text-xs text-text-muted">Top picks</span>
            </div>

            {/* Horizontal scroll cards */}
            <div
              className="flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-none] [&::-webkit-scrollbar]:hidden"
            >
              {featuredTurfs.map((turf, i) => (
                <div key={turf.id} className="shrink-0 w-65">
                  <TurfCard turf={turf} delay={i} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── City Filter ── */}
        {/* <section className="mb-3">
          <div
            className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[ALL, ...CITIES].map((city) => {
              const isActive = cityFilter === city;
              return (
                <button
                  key={city}
                  className={`shrink-0 py-2 px-4 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[13px] ${isActive ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
                  onClick={() => setCityFilter(city)}
                  aria-pressed={isActive}
                  id={`city-filter-${city.toLowerCase().replace(/\s/g, '-')}`}
                >
                  {city === ALL ? '🌍 All Cities' : `📍 ${city}`}
                </button>
              );
            })}
          </div>
        </section> */}

        {/* ── Second Row Filters ── */}
        <section className="mb-4">
          <div
            className="flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-none] [&::-webkit-scrollbar]:hidden"
          >
            {/* Surface */}
            {SURFACES.map((s) => {
              const isActive = surfaceFilter === s;
              return (
                <button
                  key={s}
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${isActive ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
                  onClick={() => setSurfaceFilter(s)}
                  aria-pressed={isActive}
                >
                  {s === ALL ? 'All Surfaces' : s}
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto px-4 pt-2 [scrollbar-none] [&::-webkit-scrollbar]:hidden"
          >
            {/* Size */}
            {SIZES.map((sz) => {
              const isActive = sizeFilter === sz;
              return (
                <button
                  key={sz}
                  className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${isActive ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
                  onClick={() => setSizeFilter(sz)}
                  aria-pressed={isActive}
                >
                  {sz === ALL ? 'All Sizes' : sz}
                </button>
              );
            })}

            {/* Divider */}
            <div className="w-px h-5 bg-border shrink-0" />

            {/* Sort */}
            <button
              className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${sortBy === 'rating' ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
              onClick={() => setSortBy('rating')}
            >
              ⭐ Top Rated
            </button>
            <button
              className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${sortBy === 'price_asc' ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
              onClick={() => setSortBy('price_asc')}
            >
              💰 Low Price
            </button>
            <button
              className={`shrink-0 py-1.5 px-3.5 rounded-full border-[1.5px] font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap text-[11px] ${sortBy === 'price_desc' ? 'border-accent text-accent bg-accent-subtle' : 'border-border bg-transparent text-text-secondary hover:border-accent hover:text-accent hover:bg-accent-subtle'}`}
              onClick={() => setSortBy('price_desc')}
            >
              👑 Premium
            </button>
          </div>
        </section>

        {/* ── All Turfs Grid ── */}
        <section className="px-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-text-primary">
              {query || cityFilter !== ALL ? '🔍 Results' : '🏟️ All Turfs'}
            </h2>
            <span className="text-[13px] text-text-muted">
              {filtered.length} found
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-muted animate-fade-in">
              <span className="text-[48px] leading-none">🏜️</span>
              <div className="font-semibold text-text-secondary">
                No turfs found
              </div>
              <div className="text-[13px]">
                Try a different search or filter
              </div>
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
