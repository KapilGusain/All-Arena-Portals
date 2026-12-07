import Link from 'next/link';
import type { Metadata } from 'next';
import Navbar from '@/components/ui/Navbar';
import Footer from '@/components/ui/Footer';
import HelpSupportButton from '@/components/ui/HelpSupportButton';
import { SITE_CONTACT } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Privacy Policy — AllArena',
  description: 'How AllArena collects, uses, and protects your personal information.',
};

export default function PrivacyPage() {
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
          <h1 className="font-display font-bold text-base text-text-primary">Privacy Policy</h1>
        </div>
        <HelpSupportButton compact />
      </header>

      <main className="pb-24 px-4 pt-6">
        <article className="bg-card border border-border rounded-2xl p-5 md:p-7 space-y-5 text-sm text-text-secondary leading-relaxed">
          <div>
            <h2 className="font-display text-xl font-extrabold text-text-primary">
              Privacy Policy
            </h2>
            <p className="text-xs text-text-muted mt-1">Last updated: November 2026</p>
          </div>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">1. Information We Collect</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-text-primary">Account &amp; Contact Details:</strong> Name, email address,
                and mobile number used for registration, OTP verification, and booking confirmations.
              </li>
              <li>
                <strong className="text-text-primary">Booking Details:</strong> Selected arena, date, time slots,
                and booking status.
              </li>
              <li>
                <strong className="text-text-primary">Payment Metadata:</strong> Payment order and transaction IDs
                from Razorpay. We do not store your card numbers, UPI PINs, or bank credentials.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">2. How We Use Your Information</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>To create and manage your {SITE_CONTACT.brandName} account and verify logins via OTP.</li>
              <li>To process arena bookings, send booking confirmations, and coordinate with venue owners.</li>
              <li>To process refunds and respond to customer support queries.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">3. Data Sharing &amp; Security</h3>
            <p>
              We only share necessary booking details (such as your name, phone number, and booked slot) with the
              respective arena owner to facilitate your reservation, and with Razorpay to process payments securely.
              We do not sell your personal information to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">4. Cookies &amp; Sessions</h3>
            <p>
              We use secure HTTP-only authentication cookies to keep you signed in and protect your account.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-display font-bold text-base text-text-primary">5. Contact Us</h3>
            <p>
              For privacy-related requests or data inquiries, reach out to{' '}
              <a href={`mailto:${SITE_CONTACT.email}`} className="text-accent hover:underline">
                {SITE_CONTACT.email}
              </a>{' '}
              or call{' '}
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
