import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TURF Owner Portal',
  description: 'Manage your turf, bookings, and earnings — all in one place.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
