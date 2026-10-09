'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSith } from '@fortawesome/free-brands-svg-icons';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass';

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

const QUICK_SUGGESTIONS = ['Football', 'Cricket', 'Futsal', 'Badminton', 'Mumbai', 'Delhi', 'Bengaluru'];

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [turfs, setTurfs] = useState<TurfFromDB[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/turfs')
      .then((r) => r.json())
      .then((d) => {
        setTurfs(d.turfs ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const featuredTurfs = turfs.filter((t) => t.featured);

  const results = query.trim()
    ? turfs.filter(
        (t) =>
          t.name.toLowerCase().includes(query.toLowerCase()) ||
          t.location.toLowerCase().includes(query.toLowerCase()) ||
          t.city.toLowerCase().includes(query.toLowerCase()) ||
          t.sports.some((s) => s.toLowerCase().includes(query.toLowerCase()))
      )
    : [];

  return (
    <>
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.92)] backdrop-blur-md border-b border-border py-3.5 px-4">
        <h1 className="font-display text-xl font-extrabold mb-3 flex items-center gap-2 text-text-primary">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-accent text-lg" /> Search Turfs
        </h1>
        <div className="relative flex items-center">
          <span className="absolute left-3.5 text-text-muted pointer-events-none text-base">
            <FontAwesomeIcon icon={faMagnifyingGlass} />
          </span>
          <input
            id="search-page-input"
            className="w-full bg-elevated border border-border rounded-full py-3 pr-9 pl-11 text-sm text-text-primary outline-none transition-all duration-200 focus:border-accent focus:shadow-[0_0_15px_rgba(0,230,118,0.2)] placeholder:text-text-muted"
            type="search"
            placeholder="Search by city, turf name, or sport…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Search turfs"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3 text-text-muted hover:text-text-primary text-xs font-bold bg-border/40 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      <main className="pt-4 px-4 pb-[100px]">
        {/* Quick Suggestion Pills */}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_SUGGESTIONS.map((item) => (
            <button
              key={item}
              onClick={() => setQuery(item)}
              className={`shrink-0 py-1 px-3 rounded-full text-xs font-semibold border transition-all duration-200 ${
                query.toLowerCase() === item.toLowerCase()
                  ? 'bg-accent text-black border-accent font-bold'
                  : 'bg-elevated border-border text-text-muted hover:border-accent hover:text-accent'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-16 text-center text-text-muted animate-pulse font-medium text-sm">
            ⚡ Loading venue database...
          </div>
        ) : !query.trim() ? (
          /* Empty Search Query -> Show FEATURED TURFS section */
          <div className="animate-fade-in space-y-6">
            <div className="bg-linear-to-r from-accent/10 to-purple-500/10 border border-accent/20 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-accent uppercase tracking-wider mb-0.5">Top-Rated Venues</div>
                <div className="text-sm font-semibold text-text-primary">Type above to search or explore our featured turfs</div>
              </div>
              <span className="text-2xl">🏆</span>
            </div>

            {/* Featured Turfs Section */}
            {featuredTurfs.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="font-display text-lg font-extrabold text-text-primary flex items-center gap-2">
                    <FontAwesomeIcon icon={faSith} className="text-yellow-400" /> Featured Turfs
                  </h2>
                  <span className="text-xs font-semibold text-accent bg-accent/10 px-2.5 py-1 rounded-full border border-accent/20">
                    {featuredTurfs.length} Handpicked
                  </span>
                </div>

                <div className="flex flex-col gap-4 md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
                  {featuredTurfs.map((turf, i) => (
                    <TurfCard key={turf.id} turf={turf} delay={i} />
                  ))}
                </div>
              </section>
            )}

            {/* All Turfs Fallback if featured empty */}
            {featuredTurfs.length === 0 && (
              <section>
                <div className="font-display text-base font-bold text-text-primary mb-3">
                  🏟️ Popular Turfs
                </div>
                <div className="flex flex-col gap-4 md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
                  {turfs.slice(0, 6).map((turf, i) => (
                    <TurfCard key={turf.id} turf={turf} delay={i} />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : results.length === 0 ? (
          /* Search query has no matches */
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-3 text-text-muted animate-fade-in">
            <span className="text-[52px] leading-none">🔍</span>
            <div className="text-lg font-bold text-text-primary">
              No turfs found for &quot;{query}&quot;
            </div>
            <div className="text-xs text-text-secondary max-w-64">
              Try searching by city (e.g. Mumbai, Delhi), sport (e.g. Football), or clear query.
            </div>
            <button
              onClick={() => setQuery('')}
              className="mt-3 px-5 py-2 rounded-full bg-elevated border border-border text-accent font-bold text-xs hover:border-accent transition-all cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        ) : (
          /* Search query HAS matches -> Show matching search results ONLY (featured turfs removed) */
          <div className="animate-fade-in space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-text-muted border-b border-border/60 pb-2">
              <span>Search Results</span>
              <span className="text-accent font-bold">{results.length} venue{results.length !== 1 ? 's' : ''} found</span>
            </div>
            <div className="flex flex-col gap-4 md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
              {results.map((turf, i) => (
                <TurfCard key={turf.id} turf={turf} delay={i} />
              ))}
            </div>
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}

