'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CompassIcon, SearchIcon, UserIcon } from '@/components/ui/Icons';

const NAV_ITEMS = [
  { href: '/', icon: CompassIcon, label: 'Explore' },
  { href: '/search', icon: SearchIcon, label: 'Search' },
  { href: '/dashboard', icon: UserIcon, label: 'Dashboard' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-surface/95 backdrop-blur-md border-t border-border pb-[max(8px,env(safe-area-inset-bottom))] pt-2 z-50"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="max-w-lg mx-auto flex items-center justify-around px-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex flex-col items-center gap-1 py-1.5 px-5 rounded-lg cursor-pointer transition-[color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent no-underline ${
                isActive ? 'bg-elevated/80' : 'hover:bg-elevated/40'
              }`}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-[18px] h-[18px] transition-colors duration-150 ${
                  isActive ? 'text-accent' : 'text-text-muted group-hover:text-text-secondary'
                }`}
              />
              <span
                className={`text-xs font-medium transition-colors duration-150 ${
                  isActive ? 'text-text-primary' : 'text-text-secondary group-hover:text-text-primary'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
