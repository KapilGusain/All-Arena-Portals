import Link from 'next/link';
import { FaEnvelope, FaInstagram, FaMapMarkerAlt, FaObjectGroup, FaPhoneAlt } from 'react-icons/fa';
import { SITE_CONTACT } from '@/lib/site-config';

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-border bg-surface/60 px-4 pt-8 pb-6 text-text-secondary">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Brand */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-linear-to-br from-accent to-[#FFB86B] flex items-center justify-center text-[18px] font-black text-black shrink-0">
              <FaObjectGroup />
            </div>
            <div>
              <div className="font-display font-extrabold text-base text-text-primary leading-none">
                {SITE_CONTACT.brandName}
              </div>
              <div className="text-[11px] text-text-muted mt-0.5">Book sports grounds &amp; turfs</div>
            </div>
          </div>
          <p className="text-xs text-text-muted leading-relaxed">
            Discover and book verified sports turfs near you with real-time slot availability and instant confirmation.
          </p>
        </div>

        {/* Legal & Policies */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-3">
            Legal &amp; Policies
          </h3>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/terms" className="text-text-secondary hover:text-accent transition-colors no-underline">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="text-text-secondary hover:text-accent transition-colors no-underline">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/refund-policy" className="text-text-secondary hover:text-accent transition-colors no-underline">
                Refund &amp; Cancellation Policy
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact Information */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-3">
            Contact Us
          </h3>
          <ul className="space-y-2.5 text-xs">
            <li>
              <a
                href={`mailto:${SITE_CONTACT.email}`}
                className="inline-flex items-center gap-2 text-text-secondary hover:text-accent transition-colors no-underline break-all"
              >
                <span className="text-accent shrink-0" aria-hidden="true">
                  <FaEnvelope />
                </span>
                <span>{SITE_CONTACT.email}</span>
              </a>
            </li>
            <li>
              <a
                href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-2 text-text-secondary hover:text-accent transition-colors no-underline"
              >
                <span className="text-accent shrink-0" aria-hidden="true">
                  <FaPhoneAlt />
                </span>
                <span>{SITE_CONTACT.phone}</span>
              </a>
            </li>
            <li>
              <a
                href={SITE_CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-text-secondary hover:text-accent transition-colors no-underline"
              >
                <span className="text-accent shrink-0" aria-hidden="true">
                  <FaInstagram />
                </span>
                <span>{SITE_CONTACT.instagramHandle}</span>
              </a>
            </li>
            <li className="flex items-start gap-2 text-text-secondary leading-relaxed">
              <span className="text-accent shrink-0 mt-0.5" aria-hidden="true">
                <FaMapMarkerAlt />
              </span>
              <span>{SITE_CONTACT.operatingAddress}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-text-muted">
        <span>© {new Date().getFullYear()} {SITE_CONTACT.brandName}. All rights reserved.</span>
        <span>Payments secured by Razorpay</span>
      </div>
    </footer>
  );
}
