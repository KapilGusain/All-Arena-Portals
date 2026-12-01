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

const SWIPE_THRESHOLD = 45;

export default function TurfImageGallery({ images, turfName, badge }: TurfImageGalleryProps) {
  const [current, setCurrent] = useState(0);
  const displayImages = images && images.length > 0 ? images : [DEFAULT_TURF_IMAGE];
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  // Swipe / drag state
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const isHorizontalRef = useRef<boolean | null>(null);

  const prev = () => setCurrent((c) => (c === 0 ? displayImages.length - 1 : c - 1));
  const next = () => setCurrent((c) => (c === displayImages.length - 1 ? 0 : c + 1));

  const currentIsVideo = isVideoUrl(displayImages[current] || '');
  const canSwipe = displayImages.length > 1;

  const isInteractiveTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('button, a, input'));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!canSwipe || isInteractiveTarget(e.target)) return;
    const touch = e.touches[0];
    startPosRef.current = { x: touch.clientX, y: touch.clientY };
    isHorizontalRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!canSwipe || !startPosRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startPosRef.current.x;
    const dy = touch.clientY - startPosRef.current.y;

    if (isHorizontalRef.current === null) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
      }
    }

    if (isHorizontalRef.current) {
      setIsDragging(true);
      setDragOffset(dx);
    }
  };

  const finishSwipe = () => {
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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!canSwipe || e.button !== 0 || isInteractiveTarget(e.target)) return;
    if (e.target instanceof HTMLElement && e.target.closest('video')) return;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    isHorizontalRef.current = true;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!canSwipe || !startPosRef.current || !isDragging) return;
    setDragOffset(e.clientX - startPosRef.current.x);
  };

  return (
    <div
      className={`relative overflow-hidden bg-card ${canSwipe ? 'touch-pan-y select-none' : ''}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={finishSwipe}
      onTouchCancel={finishSwipe}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={finishSwipe}
      onMouseLeave={finishSwipe}
    >
      {/* Track */}
      <div
        className={`flex ${isDragging ? '' : 'transition-transform duration-350 ease-in-out'}`}
        style={{ transform: `translateX(calc(-${current * 100}% + ${dragOffset}px))` }}
        aria-live="polite"
      >
        {displayImages.map((src, i) => {
          const isVideo = isVideoUrl(src);
          const actualSrc = failedImages[i] || !src || src.trim() === '' ? DEFAULT_TURF_IMAGE : src;
          return (
            <div className="shrink-0 w-full" key={i}>
              <div className="relative h-72 sm:h-96 md:h-120 bg-[#07090e] flex items-center justify-center overflow-hidden">
                {/* Ambient blurred backdrop so letterbox margins blend gracefully */}
                {!isVideo && (
                  <div
                    className="absolute inset-0 bg-center bg-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                    style={{ backgroundImage: `url(${actualSrc})` }}
                  />
                )}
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
                    onError={() => setFailedImages((prev) => ({ ...prev, [i]: true }))}
                    className="relative z-1 object-contain w-full h-full max-h-full"
                  />
                )}
                {/* Smooth bottom gradient into page content */}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-[#120B0E] to-transparent pointer-events-none z-2" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Badge */}
      {badge && (
        <div className="absolute top-3 left-3 pointer-events-none">
          <span className="bg-black/65 backdrop-blur-md rounded-full py-1 px-3 text-xs font-bold text-white border border-white/10">
            {badge}
          </span>
        </div>
      )}

      {/* Media count */}
      <div className="absolute top-3 right-3 bg-black/60 text-white text-xs font-semibold py-1 px-2.5 rounded-full backdrop-blur-sm pointer-events-none" aria-label={`Media ${current + 1} of ${displayImages.length}`}>
        {currentIsVideo ? '🎥' : '📷'} {current + 1}/{displayImages.length}
      </div>

      {/* Prev / Next */}
      {displayImages.length > 1 && (
        <>
          <button
            onClick={prev}
            aria-label="Previous item"
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 border border-white/15 rounded-full w-9 h-9 flex items-center justify-center cursor-pointer text-white text-base backdrop-blur-sm transition-colors duration-200 hover:bg-black/60 z-10"
          >
            ‹
          </button>
          <button
            onClick={next}
            aria-label="Next item"
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 border border-white/15 rounded-full w-9 h-9 flex items-center justify-center cursor-pointer text-white text-base backdrop-blur-sm transition-colors duration-200 hover:bg-black/60 z-10"
          >
            ›
          </button>
        </>
      )}

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10" role="tablist" aria-label="Media navigation">
        {displayImages.map((_, i) => (
          <button
            key={i}
            className={`h-1.5 transition-all duration-200 border-none cursor-pointer ${i === current ? 'bg-white w-5 rounded-[3px]' : 'bg-white/40 w-1.5 rounded-full'}`}
            onClick={() => setCurrent(i)}
            role="tab"
            aria-selected={i === current}
            aria-label={`Go to media ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
