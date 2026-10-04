'use client';

import { useState } from 'react';
import Image from 'next/image';

interface TurfImageGalleryProps {
  images: string[];
  turfName: string;
  badge?: string;
}

export default function TurfImageGallery({ images, turfName, badge }: TurfImageGalleryProps) {
  const [current, setCurrent] = useState(0);

  const prev = () => setCurrent((c) => (c === 0 ? images.length - 1 : c - 1));
  const next = () => setCurrent((c) => (c === images.length - 1 ? 0 : c + 1));

  return (
    <div className="relative overflow-hidden">
      {/* Track */}
      <div
        className="flex transition-transform duration-350 ease-in-out"
        style={{ transform: `translateX(-${current * 100}%)` }}
        aria-live="polite"
      >
        {images.map((src, i) => (
          <div className="shrink-0 w-full" key={i}>
            <div className="relative h-70 md:h-115">
              <Image
                src={src}
                alt={`${turfName} photo ${i + 1}`}
                fill
                sizes="(max-width: 430px) 100vw, 430px"
                className="object-cover block w-full h-full"
                loading="eager"
                priority={i === 0}
              />
              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-linear-to-t from-[#0d0f14b3] via-transparent to-transparent pointer-events-none" />
            </div>
          </div>
        ))}
      </div>

      {/* Badge */}
      {badge && (
        <div className="absolute top-3 left-3">
          <span className="bg-black/65 backdrop-blur-md rounded-full py-1 px-3 text-xs font-bold text-white border border-white/10">
            {badge}
          </span>
        </div>
      )}

      {/* Photo count */}
      <div className="absolute top-3 right-3 bg-black/60 text-white text-xs font-semibold py-1 px-2.5 rounded-full backdrop-blur-sm" aria-label={`Photo ${current + 1} of ${images.length}`}>
        📷 {current + 1}/{images.length}
      </div>

      {/* Prev / Next */}
      {images.length > 1 && (
        <>
          <button
            onClick={prev}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 border border-white/15 rounded-full w-9 h-9 flex items-center justify-center cursor-pointer text-white text-base backdrop-blur-sm transition-colors duration-200 hover:bg-black/60"
          >
            ‹
          </button>
          <button
            onClick={next}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 border border-white/15 rounded-full w-9 h-9 flex items-center justify-center cursor-pointer text-white text-base backdrop-blur-sm transition-colors duration-200 hover:bg-black/60"
          >
            ›
          </button>
        </>
      )}

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5" role="tablist" aria-label="Photo navigation">
        {images.map((_, i) => (
          <button
            key={i}
            className={`h-1.5 transition-all duration-200 border-none cursor-pointer ${i === current ? 'bg-white w-5 rounded-[3px]' : 'bg-white/40 w-1.5 rounded-full'}`}
            onClick={() => setCurrent(i)}
            role="tab"
            aria-selected={i === current}
            aria-label={`Go to photo ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
