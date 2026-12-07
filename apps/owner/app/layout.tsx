import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AllArena Owner Portal',
  description: 'Manage your arena, bookings, and earnings — all in one place on AllArena.',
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
