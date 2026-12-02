'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPinIcon, StarIcon } from '@/components/ui/Icons';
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

export default function TurfCard({ turf, delay = 0 }: TurfCardProps) {
  const rawSrc = turf.images?.[0]?.trim() || '';
  const [imgSrc, setImgSrc] = useState<string>(rawSrc || DEFAULT_TURF_IMAGE);
  const turfSlug = turf.slug || slugify(turf.name) || turf.id;

  return (
    <Link
      href={`/turfs/${turfSlug}`}
      className="group block bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/16 hover:bg-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent animate-fade-in-up no-underline"
      id={`turf-card-${turf.id}`}
      style={{ animationDelay: `${Math.min(delay, 5) * 45}ms` }}
      aria-label={`${turf.name} in ${turf.location} — ${formatCurrency(turf.pricePerHour)} per hour`}
    >
      {/* Image */}
      <div className="relative h-44 overflow-hidden bg-elevated">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={`${turf.name} turf`}
          onError={() => setImgSrc(DEFAULT_TURF_IMAGE)}
          className="w-full h-full object-cover transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-90"
        />
        {turf.badge && (
          <div className="absolute top-3 left-3 bg-base/85 backdrop-blur-sm rounded-md py-1 px-2 text-[11px] font-medium text-text-primary border border-border">
            {turf.badge}
          </div>
        )}
        {turf.sports.length > 0 && (
          <div className="absolute bottom-3 right-3 flex gap-1.5">
            {turf.sports.slice(0, 2).map((s) => (
              <span
                key={s}
                className="bg-base/85 backdrop-blur-sm rounded-md py-1 px-2 text-[11px] font-medium text-text-secondary border border-border"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Body — 16px padding, 8px inner radius */}
      <div className="p-4">
        <div className="font-display text-base font-medium text-text-primary truncate">
          {turf.name}
        </div>
        <div className="mt-1 text-[13px] text-text-secondary flex items-center gap-1.5 truncate">
          <MapPinIcon className="w-4 h-4 shrink-0 text-text-muted" />
          <span className="truncate">{turf.location}</span>
        </div>

        {/* Specs row */}
        <div className="flex gap-2 mt-3 mb-4 flex-wrap">
          <span className="inline-flex items-center py-1 px-2 rounded-md text-xs font-medium bg-elevated text-text-secondary border border-border">
            {turf.surface}
          </span>
          <span className="inline-flex items-center py-1 px-2 rounded-md text-xs font-medium bg-elevated text-text-secondary border border-border">
            {turf.size}
          </span>
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[13px] tabular-nums">
            <StarIcon className="w-4 h-4 text-warning fill-warning/20" />
            <span className="font-medium text-text-primary">{turf.rating.toFixed(1)}</span>
            <span className="text-text-muted text-xs">({turf.reviewCount})</span>
          </div>
          <div className="font-mono text-sm font-medium text-text-primary tabular-nums">
            {formatCurrency(turf.pricePerHour)}
            <span className="font-body text-xs font-normal text-text-muted">/hr</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
