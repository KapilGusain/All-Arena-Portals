'use client';

import { useState } from 'react';

export default function AnimatedPitchHero() {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({
      x: Math.round(nx * 14 * 10) / 10,
      y: Math.round(ny * 10 * 10) / 10,
    });
  };

  const handlePointerLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-72 sm:h-88 lg:h-[400px] w-full rounded-2xl border border-border bg-surface overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Stadium floodlight cones */}
      <div
        className="hero-floodlight pointer-events-none absolute -top-24 left-1/4 w-72 h-96 opacity-50"
        style={{
          background:
            'conic-gradient(from 165deg at 50% 0%, rgba(237,237,237,0.11) 0deg, rgba(76,195,138,0.06) 24deg, transparent 52deg)',
        }}
      />
      <div
        className="hero-floodlight pointer-events-none absolute -top-24 right-1/4 w-72 h-96 opacity-40"
        style={{
          animationDelay: '-4.5s',
          background:
            'conic-gradient(from 165deg at 50% 0%, rgba(255,90,95,0.09) 0deg, rgba(237,237,237,0.06) 26deg, transparent 54deg)',
        }}
      />

      {/* Perspective turf surface & chalk geometry */}
      <div
        className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        }}
      >
        <svg
          viewBox="0 0 520 340"
          className="w-[106%] h-[106%] block"
          fill="none"
        >
          {/* Subtle mowed grass bands */}
          <g opacity="0.22">
            <polygon points="75,46 130,46 108,294 34,294" fill="#1D221F" />
            <polygon points="185,46 240,46 238,294 173,294" fill="#1D221F" />
            <polygon points="295,46 350,46 368,294 303,294" fill="#1D221F" />
            <polygon points="405,46 445,46 486,294 433,294" fill="#1D221F" />
          </g>

          {/* Outer touchlines (perspective trapezoid) */}
          <polygon
            points="75,46 445,46 486,294 34,294"
            stroke="rgba(237,237,237,0.34)"
            strokeWidth="1.5"
            className="pitch-line-draw"
          />

          {/* Halfway line */}
          <line
            x1="260"
            y1="46"
            x2="260"
            y2="294"
            stroke="rgba(237,237,237,0.26)"
            strokeWidth="1.25"
            className="pitch-line-draw"
          />

          {/* Center circle (foreshortened ellipse) */}
          <ellipse
            cx="260"
            cy="168"
            rx="46"
            ry="34"
            stroke="rgba(237,237,237,0.28)"
            strokeWidth="1.25"
            className="pitch-line-draw"
          />
          <circle cx="260" cy="168" r="3.5" fill="#FF5A5F" />

          {/* Left penalty area */}
          <polygon
            points="64,108 124,108 114,228 46,228"
            stroke="rgba(237,237,237,0.26)"
            strokeWidth="1.25"
            className="pitch-line-draw"
          />
          <polygon
            points="56,138 84,138 80,198 49,198"
            stroke="rgba(237,237,237,0.18)"
            strokeWidth="1"
          />

          {/* Right penalty area */}
          <polygon
            points="396,108 456,108 474,228 406,228"
            stroke="rgba(237,237,237,0.26)"
            strokeWidth="1.25"
            className="pitch-line-draw"
          />
          <polygon
            points="436,138 464,138 471,198 440,198"
            stroke="rgba(237,237,237,0.18)"
            strokeWidth="1"
          />

          {/* Corner arcs */}
          <path d="M 74 58 A 14 10 0 0 0 88 46" stroke="rgba(237,237,237,0.22)" strokeWidth="1" />
          <path d="M 432 46 A 14 10 0 0 0 446 58" stroke="rgba(237,237,237,0.22)" strokeWidth="1" />
          <path d="M 36 278 A 16 12 0 0 1 52 294" stroke="rgba(237,237,237,0.22)" strokeWidth="1" />
          <path d="M 468 294 A 16 12 0 0 1 484 278" stroke="rgba(237,237,237,0.22)" strokeWidth="1" />

          {/* Animated tactical play arcs */}
          <path
            id="play-arc-1"
            d="M 118 205 Q 198 112 292 148 T 418 164"
            stroke="#FF5A5F"
            strokeWidth="2"
            strokeLinecap="round"
            className="hero-pass-arc"
          />
          <path
            id="play-arc-2"
            d="M 398 228 Q 310 250 226 188 T 108 142"
            stroke="#4CC38A"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="hero-pass-arc-delayed"
          />

          {/* Player / tactical nodes */}
          <circle cx="118" cy="205" r="4" fill="#EDEDED" opacity="0.85" />
          <circle cx="292" cy="148" r="4" fill="#FF5A5F" />
          <circle cx="418" cy="164" r="4.5" fill="#FF5A5F" />
          <circle cx="398" cy="228" r="4" fill="#4CC38A" />
          <circle cx="108" cy="142" r="4" fill="#EDEDED" opacity="0.85" />
        </svg>
      </div>

      {/* Edge vignette so the pitch sits naturally in the dark frame */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(17, 19, 18, 0.72) 100%)',
        }}
      />
    </div>
  );
}
