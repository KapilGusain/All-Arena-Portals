'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', icon: '⚽', label: 'Explore' },
  { href: '/search', icon: '🔍', label: 'Search' },
  { href: '/bookings', icon: '📋', label: 'My Bookings' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav 
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] md:max-w-[1024px] bg-[#161b22e6] backdrop-blur-[16px] border-t border-border flex items-center justify-around pb-[max(8px,env(safe-area-inset-bottom))] pt-2 z-50 md:rounded-t-[20px] md:border-l md:border-r" 
      role="navigation" 
      aria-label="Main navigation"
    >
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === '/'
            ? pathname === '/'
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="group flex flex-col items-center gap-1 py-1.5 px-5 rounded-md cursor-pointer transition-all duration-200"
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <span 
              className={`text-[22px] leading-none transition-transform duration-200 ${isActive ? 'scale-[1.15] drop-shadow-[0_0_6px_#00E676]' : ''}`} 
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <span 
              className={`text-[10px] font-semibold tracking-[0.05em] transition-colors duration-200 ${isActive ? 'text-accent' : 'text-text-muted'}`}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
