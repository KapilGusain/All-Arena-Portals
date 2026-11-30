'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CgProfile } from "react-icons/cg";
import { FaSearch } from 'react-icons/fa';

const NAV_ITEMS = [
  { href: '/', icon: '⚽', label: 'Explore' },
  { href: '/search', icon: <FaSearch />, label: 'Search' },
  { href: '/dashboard', icon: <CgProfile />, label: 'Dashboard' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav 
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-107.5 md:max-w-5xl bg-[#21141Ae6] backdrop-blur-lg border-t border-border flex items-center justify-around pb-[max(8px,env(safe-area-inset-bottom))] pt-2 z-50 md:rounded-t-[20px] md:border-l md:border-r" 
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
              className={`text-[22px] leading-none transition-transform duration-200 ${isActive ? 'scale-[1.15] drop-shadow-[0_0_6px_#FF5A5F]' : ''}`} 
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <span 
              className={`text-[10px] font-semibold tracking-wider transition-colors duration-200 ${isActive ? 'text-accent' : 'text-text-secondary group-hover:text-text-primary'}`}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
