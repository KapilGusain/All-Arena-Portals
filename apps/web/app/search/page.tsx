'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/ui/Navbar';
import TurfCard from '@/components/ui/TurfCard';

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
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-3 px-4">
        <h1 className="font-display text-xl font-extrabold mb-2.5">
          🔍 Search Turfs
        </h1>
        <div className="relative flex items-center">
          <span className="absolute left-3.5 text-text-muted pointer-events-none text-base">🔍</span>
          <input
            id="search-page-input"
            className="w-full bg-elevated border border-border rounded-full py-3 pr-4 pl-11 text-sm text-text-primary outline-none transition-colors duration-200 focus:border-accent placeholder:text-text-muted"
            type="search"
            placeholder="City, turf name, sport…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Search turfs"
          />
        </div>
      </header>

      <main className="pt-4 px-4 pb-[100px]">
        {loading ? (
          <div className="py-12 text-center text-text-muted animate-pulse">
            Loading turfs from database...
          </div>
        ) : !query.trim() ? (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-muted mt-10">
            <span className="text-[48px] leading-none">⚽</span>
            <div className="text-base font-semibold text-text-secondary">
              Search for turfs
            </div>
            <div className="text-[13px]">
              Try &quot;Football&quot;, &quot;Mumbai&quot;, &quot;Cricket&quot;
            </div>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3 text-text-muted mt-10">
            <span className="text-[48px] leading-none">😕</span>
            <div className="text-base font-semibold text-text-secondary">
              No results for &quot;{query}&quot;
            </div>
            <div className="text-[13px]">Try a different search query</div>
          </div>
        ) : (
          <div className="flex flex-col gap-[14px] md:grid md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] md:gap-5">
            <div className="text-[13px] text-text-muted mb-1 col-span-full">
              {results.length} result{results.length !== 1 ? 's' : ''} for &quot;{query}&quot;
            </div>
            {results.map((turf, i) => (
              <TurfCard key={turf.id} turf={turf} delay={i} />
            ))}
          </div>
        )}
      </main>

      <Navbar />
    </>
  );
}
