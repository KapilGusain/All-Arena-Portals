import Navbar from '@/components/ui/Navbar';
import Link from 'next/link';

export default function BookingsPage() {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[rgba(13,15,20,0.9)] backdrop-blur-md border-b border-border py-4 px-4">
        <h1 className="font-display text-xl font-extrabold">
          📋 My Bookings
        </h1>
      </header>

      <main className="pt-10 px-4 pb-[100px] flex flex-col items-center text-center">
        <div className="text-[64px] mb-5">📋</div>
        <h2 className="font-display text-[22px] font-extrabold mb-2">
          No Bookings Yet
        </h2>
        <p className="text-sm text-text-muted mb-7 max-w-[280px]">
          Your booking history will appear here once you book a turf. Start exploring!
        </p>
        <Link href="/" className="no-underline flex items-center justify-center gap-2 bg-accent text-black font-display font-bold text-[15px] py-3.5 px-6 rounded-full border-none cursor-pointer transition-all duration-200 ease-in-out shadow-[0_4px_20px_var(--color-accent-glow)] min-h-[52px] hover:bg-[#1aff88] hover:shadow-[0_6px_28px_rgba(0,230,118,0.45)] hover:-translate-y-[1px]">
          🏟️ Explore Turfs
        </Link>
      </main>

      <Navbar />
    </>
  );
}
