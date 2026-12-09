'use client';

import { useState, useRef } from 'react';
import { DEFAULT_TURF_IMAGE } from '@/lib/utils';

interface TurfImageGalleryProps {
  images: string[];
  turfName: string;
  badge?: string;
}

const isVideoUrl = (url: string) => {
  return /\.(mp4|webm|mov|mkv|avi|m4v)/i.test(url) || url.includes('/video/upload/');
};

const SWIPE_THRESHOLD = 40;

export default function TurfImageGallery({ images, turfName, badge }: TurfImageGalleryProps) {
  const [current, setCurrent] = useState(0);
  const displayImages = images && images.length > 0 ? images : [DEFAULT_TURF_IMAGE];
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  // Unified pointer/touch swipe state
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startPosRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const isHorizontalRef = useRef<boolean | null>(null);

  const prev = () => setCurrent((c) => (c === 0 ? displayImages.length - 1 : c - 1));
  const next = () => setCurrent((c) => (c === displayImages.length - 1 ? 0 : c + 1));

  const currentIsVideo = isVideoUrl(displayImages[current] || '');
  const canSwipe = displayImages.length > 1;

  const isInteractiveTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('button, a, input, video'));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipe || isInteractiveTarget(e.target)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    startPosRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    isHorizontalRef.current = e.pointerType === 'mouse' ? true : null;
    if (e.pointerType === 'mouse') {
      setIsDragging(true);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipe || !startPosRef.current || startPosRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;

    if (isHorizontalRef.current === null) {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        isHorizontalRef.current = Math.abs(dx) >= Math.abs(dy);
      }
    }

    if (isHorizontalRef.current) {
      setIsDragging(true);
      setDragOffset(dx);
    }
  };

  const finishSwipe = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && startPosRef.current && startPosRef.current.pointerId === e.pointerId) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }

    if (isDragging) {
      if (dragOffset < -SWIPE_THRESHOLD) {
        next();
      } else if (dragOffset > SWIPE_THRESHOLD) {
        prev();
      }
    }
    startPosRef.current = null;
    isHorizontalRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  return (
    <div
      className={`relative overflow-hidden bg-card rounded-2xl border border-border ${
        canSwipe ? 'touch-pan-y select-none cursor-grab active:cursor-grabbing' : ''
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
    >
      {/* Track */}
      <div
        className={`flex ${
          isDragging ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
        style={{ transform: `translateX(calc(-${current * 100}% + ${dragOffset}px))` }}
        aria-live="polite"
      >
        {displayImages.map((src, i) => {
          const isVideo = isVideoUrl(src);
          const actualSrc = failedImages[i] || !src || src.trim() === '' ? DEFAULT_TURF_IMAGE : src;
          return (
            <div className="shrink-0 w-full" key={i}>
              <div className="relative h-72 sm:h-96 md:h-110 bg-surface flex items-center justify-center overflow-hidden">
                {isVideo ? (
                  <video
                    src={actualSrc}
                    controls
                    playsInline
                    className="relative z-1 object-contain w-full h-full max-h-full"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={actualSrc}
                    alt={`${turfName} photo ${i + 1}`}
                    draggable={false}
                    onError={() => setFailedImages((prevState) => ({ ...prevState, [i]: true }))}
                    className="relative z-1 object-contain w-full h-full max-h-full select-none pointer-events-none"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-base/80 to-transparent pointer-events-none z-2" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Badge */}
      {badge && (
        <div className="absolute top-3 left-3 pointer-events-none z-10">
          <span className="bg-base/85 backdrop-blur-sm rounded-md py-1 px-2.5 text-xs font-medium text-text-primary border border-border">
            {badge}
          </span>
        </div>
      )}

      {/* Media count */}
      <div
        className="absolute top-3 right-3 bg-base/85 text-text-primary text-xs font-mono tabular-nums py-1 px-2.5 rounded-md border border-border backdrop-blur-sm pointer-events-none z-10"
        aria-label={`Media ${current + 1} of ${displayImages.length}`}
      >
        {currentIsVideo ? 'Video · ' : ''}
        {current + 1} / {displayImages.length}
      </div>

      {/* Prev / Next buttons */}
      {displayImages.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous image"
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-base/80 border border-border rounded-lg w-9 h-9 flex items-center justify-center cursor-pointer text-text-primary text-lg backdrop-blur-sm transition-colors duration-150 hover:bg-elevated z-10"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next image"
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-base/80 border border-border rounded-lg w-9 h-9 flex items-center justify-center cursor-pointer text-text-primary text-lg backdrop-blur-sm transition-colors duration-150 hover:bg-elevated z-10"
          >
            ›
          </button>
        </>
      )}

      {/* Dots */}
      {displayImages.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10" role="tablist" aria-label="Media navigation">
          {displayImages.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`h-1.5 transition-all duration-150 border-none cursor-pointer ${
                i === current ? 'bg-text-primary w-5 rounded-sm' : 'bg-text-primary/40 w-1.5 rounded-full'
              }`}
              onClick={() => setCurrent(i)}
              role="tab"
              aria-selected={i === current}
              aria-label={`Go to media ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
