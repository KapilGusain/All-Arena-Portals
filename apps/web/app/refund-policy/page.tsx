import Link from 'next/link';
import type { Metadata } from 'next';
import Navbar from '@/components/ui/Navbar';
import Footer from '@/components/ui/Footer';
import HelpSupportButton from '@/components/ui/HelpSupportButton';
import { SITE_CONTACT } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy — AllArena',
  description: 'Cancellation window, refund eligibility, and processing timelines on AllArena.',
};

export default function RefundPolicyPage() {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[#120B0Ed9] backdrop-blur-lg border-b border-border py-3 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to home"
            className="flex items-center justify-center w-9 h-9 bg-elevated border border-border rounded-md no-underline text-base shrink-0 hover:border-accent transition-colors"
          >
            ←
          </Link>
          <h1 className="font-display font-bold text-base text-text-primary">Refund &amp; Cancellation Policy</h1>
        </div>
        <HelpSupportButton compact />
      </header>

      <main className="pb-24 px-4 pt-6">
        <article className="bg-card border border-border rounded-2xl p-5 md:p-7 space-y-5 text-sm text-text-secondary leading-relaxed">
          <div>
            <h2 className="font-display text-xl font-extrabold text-text-primary">
              Refund &amp; Cancellation Policy
            </h2>
            <p className="text-xs text-text-muted mt-1">Last updated: November 2026</p>
          </div>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">1. Cancellation Window</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-text-primary">3+ Hours Before Slot Start:</strong> Bookings cancelled at least
                3 hours prior to the scheduled start time are eligible for a full refund.
              </li>
              <li>
                <strong className="text-text-primary">Within 3 Hours of Slot Start:</strong> Cancellations made less
                than 3 hours before the scheduled start time are not eligible for a refund.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">2. Failed or Duplicate Transactions</h3>
            <p>
              If a payment is deducted but the selected slot becomes unavailable before confirmation, an automatic
              refund is initiated immediately through Razorpay.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">3. Refund Processing Timeline</h3>
            <p>
              Approved refunds are credited back to your original payment method within{' '}
              <strong className="text-text-primary">5–7 business days</strong>, depending on your bank or UPI provider.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">4. How to Cancel a Booking</h3>
            <p>
              You can cancel an upcoming booking directly from your{' '}
              <Link href="/dashboard" className="text-accent hover:underline font-medium">
                Dashboard
              </Link>{' '}
              or contact our support team for assistance.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">5. Support Contact</h3>
            <p>
              If you have not received your refund after 7 business days or need help with a cancellation, contact us at{' '}
              <a href={`mailto:${SITE_CONTACT.email}`} className="text-accent hover:underline">
                {SITE_CONTACT.email}
              </a>{' '}
              or{' '}
              <a href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, '')}`} className="text-accent hover:underline">
                {SITE_CONTACT.phone}
              </a>
              .
            </p>
          </section>
        </article>

        <Footer />
      </main>

      <Navbar />
    </>
  );
}
