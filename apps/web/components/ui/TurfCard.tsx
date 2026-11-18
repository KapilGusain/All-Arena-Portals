'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatCurrency, DEFAULT_TURF_IMAGE, slugify } from '@/lib/utils';
export interface TurfCardData {
  id: string;
  slug?: string | null;
  name: string;
  location: string;
  city: string;
  rating: number;
  reviewCount: number;
  pricePerHour: number;
  surface: string;
  size: string;
  images: string[];
  sports: string[];
  badge?: string | null;
}

interface TurfCardProps {
  turf: TurfCardData;
  delay?: number;
}

const SPORT_ICONS: Record<string, string> = {
  Football: '⚽',
  Cricket: '🏏',
  Hockey: '🏑',
  Volleyball: '🏐',
  Badminton: '🏸',
  Futsal: '🏟️',
  Rugby: '🏉',
  Kabaddi: '🤼',
};

export default function TurfCard({ turf, delay = 0 }: TurfCardProps) {
  const rawSrc = turf.images?.[0]?.trim() || '';
  const [imgSrc, setImgSrc] = useState<string>(rawSrc || DEFAULT_TURF_IMAGE);
  const turfSlug = turf.slug || slugify(turf.name) || turf.id;

  return (
    <Link
      href={`/turfs/${turfSlug}`}
      className="group block bg-card border border-border rounded-sm overflow-hidden cursor-pointer transition-all duration-250 ease-in-out hover:border-accent/20 hover:-translate-y-0.5 hover:shadow-[0_8px_32px_rgba(0,0,0,0.3)] animate-fade-in-up"
      id={`turf-card-${turf.id}`}
      style={{ animationDelay: `${delay * 0.07}s` }}
      aria-label={`${turf.name} in ${turf.location} — ${formatCurrency(turf.pricePerHour)} per hour`}
    >
      {/* Image */}
      <div className="relative h-48 overflow-hidden bg-[#0a0d14] flex items-center justify-center">
        {/* Ambient blurred backdrop so letterbox margins blend seamlessly */}
        <div
          className="absolute inset-0 bg-center bg-cover blur-xl opacity-25 scale-125 pointer-events-none"
          style={{ backgroundImage: `url(${imgSrc})` }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={`${turf.name} turf`}
          onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="relative z-1 max-h-full max-w-full object-contain transition-transform duration-400 ease-in-out group-hover:scale-[1.03]"
        />
        {/* Badge */}
        {turf.badge && (
          <div className="absolute top-2.5 left-2.5 bg-black/65 backdrop-blur-sm rounded-full py-1 px-2.5 text-[11px] font-bold text-white border border-white/10">
            {turf.badge}
          </div>
        )}
        {/* Sports overlay */}
        <div className="absolute bottom-2.5 right-2.5 flex gap-1">
          {turf.sports.slice(0, 2).map((s) => (
            <span
              key={s}
              title={s}
              className="bg-black/60 backdrop-blur-[6px] rounded-full py-1 px-2 text-xs"
            >
              {SPORT_ICONS[s] ?? '🎯'}
            </span>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="p-2.5">
        <div className="font-display text-gray-300 font-bold pl-1">{turf.name}</div>
        <div className="text-xs text-text-secondary flex items-center py-1 gap-1">
          <span aria-hidden="true">📍</span>
          {turf.location}
        </div>

        {/* Chips row */}
        <div className="flex gap-1.5 mb-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1 py-1 px-3 rounded-full text-xs font-semibold tracking-[0.02em] bg-accent-subtle text-accent border border-[rgba(0,230,118,0.2)]">
            {turf.surface}
          </span>
          <span className="inline-flex items-center gap-1 py-1 px-3 rounded-full text-xs font-semibold tracking-[0.02em] bg-elevated text-text-secondary border border-border">
            {turf.size}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-[13px]">
            <span className="text-warning text-xs tracking-[1px]" aria-hidden="true">★</span>
            <span className="font-bold text-[13px]">{turf.rating}</span>
            <span className="text-text-muted text-xs">
              ({turf.reviewCount})
            </span>
          </div>
          <div className="font-display text-[15px] font-bold text-accent">
            {formatCurrency(turf.pricePerHour)}
            <span className="text-[11px] font-normal text-text-muted">/hr</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
