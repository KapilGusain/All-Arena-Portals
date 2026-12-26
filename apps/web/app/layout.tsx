import type { Metadata } from "next";
import "./globals.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { SITE_URL } from "@/lib/site-config";
config.autoAddCss = false;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AllArena — Sports Arena Booking, Football Turf & Sports Grounds Near Me",
    template: "%s | AllArena",
  },
  description:
    "Instant sports arena booking, football turf booking, box cricket, and sports grounds near me. Check live court availability and book verified venues online on AllArena.",
  keywords: [
    "sports arena booking",
    "football turf booking",
    "sports grounds near me",
    "turf booking online",
    "box cricket turf",
    "book sports venue",
    "AllArena",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/allArena-LOGO.svg", type: "image/svg+xml" },
      { url: "/favicon.ico" },
    ],
    apple: "/allArena-LOGO.svg",
  },
  openGraph: {
    title: "AllArena — Sports Arena Booking & Football Turf Near Me",
    description:
      "Instant sports arena booking, football turf booking, and verified sports grounds near you with live court availability.",
    url: SITE_URL,
    siteName: "AllArena",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "AllArena — Sports Arena & Football Turf Booking",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AllArena — Sports Arena Booking & Football Turf Near Me",
    description:
      "Book verified sports grounds, football turfs, and box cricket arenas near you with real-time slot availability.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#111312",
};

import { AuthProvider } from '@/lib/auth-context';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className="bg-base text-text-primary font-body leading-[1.6] min-h-dvh overscroll-y-none">
        <AuthProvider>
          <div id="app-root" className="w-full min-h-dvh relative bg-base overflow-x-hidden">
            {children}
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
