import type { Metadata } from "next";
import "./globals.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
config.autoAddCss = false;


export const metadata: Metadata = {
  title: "AllArena — Book Sports Grounds Near You",
  description:
    "Browse and book premium sports turfs near you. Real-time availability, instant booking, and seamless experience.",
  keywords: "turf booking, sports ground, football turf, book turf online, allarena",
  openGraph: {
    title: "AllArena — Book Sports Grounds Near You",
    description: "Browse and book premium sports turfs near you on AllArena.",
    type: "website",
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
