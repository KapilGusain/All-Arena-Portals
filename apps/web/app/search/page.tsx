'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';
import { CloseIcon, SearchIcon } from '@/components/ui/Icons';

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
      {/* Sticky Search Header */}
      <header className="sticky top-0 z-40 bg-base/95 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/" className="text-xs font-medium text-text-secondary hover:text-text-primary no-underline">
                AllArena
              </Link>
              <span className="text-text-muted text-xs">/</span>
              <h1 className="font-display text-base font-medium text-text-primary">
                Search grounds
              </h1>
            </div>
            <span className="text-xs font-mono text-text-muted tabular-nums">
              {loading ? '…' : `${turfs.length} total`}
            </span>
          </div>

          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-text-muted absolute left-3.5 pointer-events-none" />
            <input
              id="search-page-input"
              className="w-full h-11 bg-surface border border-border rounded-lg pr-10 pl-10 text-sm text-text-primary outline-none transition-[border-color] duration-150 focus:border-accent/60 placeholder:text-text-muted"
              type="search"
              placeholder="Search by city, ground name, or sport"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              aria-label="Search turfs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 text-text-secondary hover:text-text-primary bg-elevated border border-border w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 space-y-8">
        {/* Quick Suggestion Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {QUICK_SUGGESTIONS.map((item) => {
            const isActive = query.toLowerCase() === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(isActive ? '' : item)}
                className={`h-8 px-3 rounded-lg text-xs font-medium border cursor-pointer transition-[color,background-color,border-color] duration-150 ${
                  isActive
                    ? 'bg-accent-subtle border-accent/50 text-text-primary'
                    : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:border-white/16'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="h-44 skeleton rounded-none" />
                <div className="p-4 space-y-3">
                  <div className="h-4 skeleton w-2/3" />
                  <div className="h-3 skeleton w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : !query.trim() ? (
          <div className="space-y-8">
            {featuredTurfs.length > 0 ? (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-lg font-medium text-text-primary">
                    Featured turfs
                  </h2>
                  <span className="text-xs font-mono text-text-muted tabular-nums">
                    {featuredTurfs.length} selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredTurfs.map((turf, i) => (
                    <TurfCard key={turf.id} turf={turf} delay={i} />
                  ))}
                </div>
              </section>
            ) : (
              <section className="space-y-4">
                <h2 className="font-display text-lg font-medium text-text-primary">
                  Popular turfs
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {turfs.slice(0, 6).map((turf, i) => (
                    <TurfCard key={turf.id} turf={turf} delay={i} />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-3 bg-card border border-border rounded-xl">
            <SearchIcon className="w-6 h-6 text-text-muted" />
            <div className="font-display text-base font-medium text-text-primary">
              No turfs found for &quot;{query}&quot;
            </div>
            <div className="text-sm text-text-secondary max-w-sm">
              Try searching by city, locality, or sport name.
            </div>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-2 h-10 px-4 rounded-lg bg-elevated border border-border text-text-primary font-medium text-xs hover:border-white/20 cursor-pointer"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-border pb-3">
              <h2 className="font-display text-lg font-medium text-text-primary">
                Search results
              </h2>
              <span className="text-xs font-mono text-text-muted tabular-nums">
                {results.length} {results.length === 1 ? 'ground' : 'grounds'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
