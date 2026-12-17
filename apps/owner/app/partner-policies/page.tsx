import Link from 'next/link';
import type { Metadata } from 'next';
import HelpSupportButton from '@/components/HelpSupportButton';

export const metadata: Metadata = {
  title: 'Partner Legal & Policies — AllArena Owner Portal',
  description:
    'Owner KYC (Aadhaar), Razorpay linked account payouts, 80/20 platform split, ₹100 advance booking, and cancellation policies.',
};

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'allarena.team@gmail.com';
const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+91 73027 12607';

export default function PartnerPoliciesPage() {
  return (
    <div className="min-h-screen bg-base text-text-primary">
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-border px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className="flex items-center justify-center w-8 h-8 bg-elevated border border-border rounded-lg no-underline text-sm text-text-primary shrink-0 hover:border-white/20 transition-colors"
          >
            ←
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/allArena-LOGO.svg" alt="AllArena" className="w-6 h-6 object-contain shrink-0" />
            <h1 className="font-display font-semibold text-sm sm:text-base text-text-primary truncate">
              Legal &amp; Partner Policies
            </h1>
          </div>
        </div>
        <HelpSupportButton compact />
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 pb-20">
        <article className="bg-card border border-border rounded-2xl p-5 sm:p-8 space-y-6 text-sm text-text-secondary leading-relaxed">
          <div className="border-b border-border pb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-text-primary">
              AllArena Partner Terms, Payouts &amp; Policies
            </h2>
            <p className="text-xs text-text-muted mt-1">
              Applies to all sports arena owners and venue partners on AllArena · Last updated: December 2026
            </p>
          </div>

          <section id="kyc" className="space-y-2 scroll-mt-20">
            <h3 className="font-display font-semibold text-base text-text-primary">
              1. Arena Registration &amp; Aadhaar Verification
            </h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                During arena registration and partner onboarding, the owner must provide a valid{' '}
                <strong className="text-text-primary">Aadhaar ID</strong> to AllArena administrators for identity and
                venue ownership verification.
              </li>
              <li>
                Arena listings remain in <strong className="text-text-primary">Pending Review</strong> until admin
                verification is completed. Submitting false or misleading identity or venue details may result in
                rejection or permanent account suspension.
              </li>
            </ul>
          </section>

          <section id="payouts" className="space-y-2 scroll-mt-20">
            <h3 className="font-display font-semibold text-base text-text-primary">
              2. Razorpay Linked Account &amp; Advance Booking Payments
            </h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                To accept online bookings, the owner must create a{' '}
                <strong className="text-text-primary">Razorpay account</strong> and link it to AllArena&apos;s admin
                Razorpay account so advance booking settlements can be transferred directly.
              </li>
              <li>
                The AllArena website charges <strong className="text-text-primary">₹100 online</strong> as an advance
                booking fee at the time a player reserves a slot.
              </li>
              <li>
                The <strong className="text-text-primary">remaining balance</strong> (total booking amount minus ₹100)
                must be collected directly by the owner from the player at the venue.
              </li>
            </ul>
          </section>

          <section id="split" className="space-y-2 scroll-mt-20">
            <h3 className="font-display font-semibold text-base text-text-primary">
              3. Revenue Split (80% Owner / 20% Platform Fee)
            </h3>
            <div className="bg-surface border border-border rounded-xl p-4 space-y-2">
              <p className="text-xs sm:text-sm">
                For every confirmed online booking advance (<strong className="text-text-primary">₹100</strong>):
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                <li>
                  <strong className="text-text-primary">80% (₹80)</strong> is transferred to the owner&apos;s linked
                  Razorpay account.
                </li>
                <li>
                  <strong className="text-text-primary">20% (₹20)</strong> is retained by AllArena as the platform
                  service fee.
                </li>
              </ul>
              <p className="text-xs text-text-muted pt-1">
                All remaining slot charges collected at the venue belong 100% to the arena owner.
              </p>
            </div>
          </section>

          <section id="cancellation" className="space-y-2 scroll-mt-20">
            <h3 className="font-display font-semibold text-base text-text-primary">
              4. Cancellation &amp; Refund Policy
            </h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-text-primary">Player Cancellation (3+ Hours Before Slot):</strong> Players who
                cancel at least 3 hours prior to the slot start time receive a full refund of the ₹100 advance booking
                fee, and the slot is automatically reopened for booking.
              </li>
              <li>
                <strong className="text-text-primary">Late Cancellation (Within 3 Hours):</strong> Cancellations made
                less than 3 hours before the scheduled start time are not eligible for a refund.
              </li>
              <li>
                <strong className="text-text-primary">Owner / Venue Cancellations:</strong> Owners must keep slot
                availability updated using Slot Management. If a confirmed booking is cancelled by the owner or the
                venue is unavailable, the player is entitled to a full refund of the advance, and repeated
                cancellations may lead to listing penalties.
              </li>
            </ul>
          </section>

          <section id="privacy" className="space-y-2 scroll-mt-20">
            <h3 className="font-display font-semibold text-base text-text-primary">
              5. Privacy &amp; Data Usage
            </h3>
            <p>
              Owner KYC documents (including Aadhaar details), contact information, and Razorpay account identifiers
              are used strictly for verification, payout routing, fraud prevention, and regulatory compliance, and are
              never sold to third parties.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t border-border">
            <h3 className="font-display font-semibold text-base text-text-primary">
              6. Partner Support
            </h3>
            <p>
              For onboarding, Razorpay linking, or payout queries, contact us at{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline font-medium">
                {SUPPORT_EMAIL}
              </a>{' '}
              or call{' '}
              <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="text-accent hover:underline font-medium">
                {SUPPORT_PHONE}
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
