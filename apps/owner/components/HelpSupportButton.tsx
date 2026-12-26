'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaEnvelope, FaHeadset, FaPhoneAlt, FaTimes } from 'react-icons/fa';

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'allarena.team@gmail.com';
const SUPPORT_PHONE1 = process.env.NEXT_PUBLIC_SUPPORT_PHONE1 || '+91 73027 12607';
const SUPPORT_PHONE2 = process.env.NEXT_PUBLIC_SUPPORT_PHONE2 || '+91 7417502999';

interface HelpSupportButtonProps {
  className?: string;
  compact?: boolean;
}

export default function HelpSupportButton({ className = '', compact = false }: HelpSupportButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Help and Support"
        title="Help & Support"
        className={`inline-flex items-center gap-1.5 bg-elevated border border-border text-text-secondary hover:text-white hover:border-accent/50 text-xs font-semibold py-1.5 px-2.5 sm:px-3 rounded-full transition-all duration-200 cursor-pointer shrink-0 ${className}`}
      >
        <span className="text-accent text-xs shrink-0" aria-hidden="true">
          <FaHeadset />
        </span>
        <span className={compact ? 'hidden sm:inline' : ''}>Help &amp; Support</span>
        {compact && <span className="sm:hidden">Help</span>}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="owner-support-modal-title"
          >
            <div
              className="w-full max-w-sm bg-card border border-border rounded-2xl p-5 shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support dialog"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-elevated border border-border text-text-secondary hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <FaTimes size={13} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center shrink-0">
                  <FaHeadset size={18} />
                </div>
                <div>
                  <h2 id="owner-support-modal-title" className="font-display font-bold text-white leading-tight">
                    Help &amp; Support
                  </h2>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Have a query? Contact our team anytime.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-elevated border border-border hover:border-accent/50 transition-colors no-underline group"
                >
                  <div className="w-9 h-9 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <FaEnvelope size={14} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
                      Email Support
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-accent transition-colors truncate">
                      {SUPPORT_EMAIL}
                    </div>
                  </div>
                </a>

                <a
                  href={`tel:${SUPPORT_PHONE1.replace(/\s+/g, '')}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-elevated border border-border hover:border-accent/50 transition-colors no-underline group"
                >
                  <div className="w-9 h-9 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <FaPhoneAlt size={14} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
                      Phone Support
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-accent transition-colors">
                      {SUPPORT_PHONE1}
                    </div>
                  </div>
                </a>
                <a
                  href={`tel:${SUPPORT_PHONE2.replace(/\s+/g, '')}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-elevated border border-border hover:border-accent/50 transition-colors no-underline group"
                >
                  <div className="w-9 h-9 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <FaPhoneAlt size={14} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
                      Phone Support
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-accent transition-colors">
                      {SUPPORT_PHONE2}
                    </div>
                  </div>
                </a>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-4 w-full py-2.5 rounded-xl bg-elevated border border-border text-xs font-semibold text-text-secondary hover:text-white transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
