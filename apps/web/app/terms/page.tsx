import Link from 'next/link';
import type { Metadata } from 'next';
import Navbar from '@/components/ui/Navbar';
import Footer from '@/components/ui/Footer';
import HelpSupportButton from '@/components/ui/HelpSupportButton';
import { SITE_CONTACT } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Terms & Conditions — AllArena',
  description: 'Terms and conditions governing turf bookings and use of the AllArena platform.',
};

export default function TermsPage() {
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
          <h1 className="font-display font-bold text-base text-text-primary">Terms &amp; Conditions</h1>
        </div>
        <HelpSupportButton compact />
      </header>

      <main className="pb-24 px-4 pt-6">
        <article className="bg-card border border-border rounded-2xl p-5 md:p-7 space-y-5 text-sm text-text-secondary leading-relaxed">
          <div>
            <h2 className="font-display text-xl font-extrabold text-text-primary">
              Terms &amp; Conditions
            </h2>
            <p className="text-xs text-text-muted mt-1">Last updated: November 2026</p>
          </div>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">1. Acceptance of Terms</h3>
            <p>
              By accessing or using {SITE_CONTACT.brandName}, you agree to be bound by these Terms &amp; Conditions.
              If you do not agree with any part of these terms, please do not use our platform.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">2. Turf Bookings &amp; Slot Usage</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>All bookings are subject to real-time slot availability at the selected sports venue.</li>
              <li>Players must arrive on time for their booked slot. Late arrival does not extend the booked duration.</li>
              <li>Users must follow venue-specific rules, including appropriate footwear, equipment care, and safety guidelines.</li>
              <li>Any damage to venue property caused by players during a booked slot may be charged directly by the venue owner.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">3. Payments &amp; Pricing</h3>
            <p>
              Slot prices are displayed per hour in Indian Rupees (INR) and are set by the respective venue owners.
              Online payments are processed securely via Razorpay. A booking is confirmed only after payment verification.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">4. Cancellations &amp; Refunds</h3>
            <p>
              Cancellations and refunds are governed by our{' '}
              <Link href="/refund-policy" className="text-accent hover:underline font-medium">
                Refund &amp; Cancellation Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">5. Account Responsibility</h3>
            <p>
              You are responsible for maintaining accurate contact details (name, email, and phone number) and keeping
              your login credentials or OTP codes confidential.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">6. Contact Information</h3>
            <p>
              For questions regarding these Terms, contact us at{' '}
              <a href={`mailto:${SITE_CONTACT.email}`} className="text-accent hover:underline">
                {SITE_CONTACT.email}
              </a>{' '}
              or{' '}
              <a href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, '')}`} className="text-accent hover:underline">
                {SITE_CONTACT.phone}
              </a>
              . Operating address: {SITE_CONTACT.operatingAddress}.
            </p>
          </section>
        </article>

        <Footer />
      </main>

      <Navbar />
    </>
  );
}
