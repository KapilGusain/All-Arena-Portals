import type { Metadata } from 'next';
import './globals.css';
import { OWNER_SITE_URL } from '@/lib/site-config';

export const metadata: Metadata = {
  metadataBase: new URL(OWNER_SITE_URL),
  title: {
    default: 'AllArena Owner Portal — List & Manage Your Sports Arena',
    template: '%s | AllArena Owner Portal',
  },
  description:
    'Partner with AllArena to list your football turf or sports arena, manage court slot availability, track bookings, and receive automated payouts.',
  keywords: [
    'AllArena Owner Portal',
    'list sports arena',
    'turf management software',
    'sports ground partner',
    'court booking management',
  ],
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/allArena-LOGO.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico' },
    ],
    apple: '/allArena-LOGO.svg',
  },
  openGraph: {
    title: 'AllArena Owner Portal — List & Manage Your Sports Arena',
    description:
      'Manage your sports grounds, per-court time slots, live bookings, and earnings in one place on AllArena.',
    url: OWNER_SITE_URL,
    siteName: 'AllArena Owner Portal',
    type: 'website',
    locale: 'en_IN',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'AllArena Owner Portal',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AllArena Owner Portal — List & Manage Your Sports Arena',
    description:
      'Manage your sports grounds, per-court time slots, live bookings, and earnings on AllArena.',
    images: ['/opengraph-image'],
  },
};

import { OwnerAuthProvider } from '@/lib/auth-context';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <OwnerAuthProvider>{children}</OwnerAuthProvider>
      </body>
    </html>
  );
}
