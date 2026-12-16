import Link from 'next/link';
import { InstagramIcon, MailIcon, MapPinIcon, PhoneIcon } from '@/components/ui/Icons';
import { SITE_CONTACT } from '@/lib/site-config';
import Image from 'next/image';

function resolveOwnerPortalUrl(): string {
  const raw = process.env.NEXT_PUBLIC_OWNER_URL?.trim().replace(/^['"]|['"]$/g, '').trim();
  if (raw) {
    const cleaned = raw.replace(/^\/+/, '');
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      return new URL(withProto).origin;
    } catch {
      return withProto.replace(/\/+$/, '');
    }
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://all-arena-owner-portal.vercel.app'
    : 'http://localhost:3001';
}

export default function Footer() {
  const ownerPortalUrl = resolveOwnerPortalUrl();
  return (
    <footer className="mt-16 border-t border-border bg-surface/50 text-text-secondary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <Image
                src="/allArena-logo.png"
                alt="AllArena"
                width={32}
                height={32}
                className="w-8 h-8 object-contain shrink-0"
                priority
              />
              <div>
                <div className="font-display font-semibold text-text-primary leading-none">
                  {SITE_CONTACT.brandName}
                </div>
                <div className="text-xs text-text-muted mt-1">Book sports venue</div>
              </div>
            </div>
            <p className="text-xs text-text-muted leading-relaxed max-w-xs">
              Discover and book verified sports arenas near you with real-time slot availability and instant confirmation.
            </p>
            <div className="pt-1">
              <p className="text-xs text-text-secondary">
                Own a sports arena?{' '}
                <a
                  href={ownerPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent text-lg font-medium hover:underline no-underline"
                >
                  Be our partner →
                </a>
              </p>
            </div>
          </div>

          {/* Legal & Policies */}
          <div>
            <h3 className="text-xs font-medium text-text-primary mb-3">
              Legal and policies
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/terms" className="text-text-secondary hover:text-text-primary transition-colors no-underline">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-text-secondary hover:text-text-primary transition-colors no-underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className="text-text-secondary hover:text-text-primary transition-colors no-underline">
                  Refund &amp; Cancellation Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="text-xs font-medium text-text-primary mb-3">
              Contact
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a
                  href={`mailto:${SITE_CONTACT.email}`}
                  className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors no-underline break-all"
                >
                  <MailIcon className="w-4 h-4 text-text-muted shrink-0" />
                  <span>{SITE_CONTACT.email}</span>
                </a>
              </li>
              <li>
                <a
                  href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors no-underline"
                >
                  <PhoneIcon className="w-4 h-4 text-text-muted shrink-0" />
                  <span>{SITE_CONTACT.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={SITE_CONTACT.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors no-underline"
                >
                  <InstagramIcon className="w-4 h-4 text-text-muted shrink-0" />
                  <span>{SITE_CONTACT.instagramHandle}</span>
                </a>
              </li>
              <li className="flex items-start gap-2 text-text-secondary leading-relaxed">
                <MapPinIcon className="w-4 h-4 text-text-muted shrink-0 mt-0.5" />
                <span>{SITE_CONTACT.operatingAddress}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-text-muted">
          <span>© {new Date().getFullYear()} {SITE_CONTACT.brandName}. All rights reserved.</span>
          {/* <span>Payments secured by Razorpay</span> */}
        </div>
      </div>
    </footer>
  );
}
