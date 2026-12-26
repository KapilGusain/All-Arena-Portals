import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Explore Sports Grounds & Football Turfs Near Me',
  description:
    'Search and filter verified sports arenas, football turfs, and box cricket grounds near you by city, sport, and surface on AllArena.',
  alternates: {
    canonical: '/search',
  },
};

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
