'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

export default function OwnerAuthGuard({ children }: { children: React.ReactNode }) {
  const { owner, loading, logout } = useOwnerAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !owner) {
      router.push('/login');
    }
  }, [owner, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base text-text-muted text-sm">
        <div className="flex items-center gap-2">
          <span className="animate-spin text-accent">⚽</span> Loading portal...
        </div>
      </div>
    );
  }

  if (!owner) {
    return null;
  }

  // Prevent access to specific venue management pages if account is not APPROVED
  // Allow dashboard and settings so the owner can request approval and manage their profile
  if (owner.status !== 'APPROVED' && pathname !== '/dashboard' && pathname !== '/settings') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base px-4 py-12">
        <div className="max-w-md w-full bg-elevated border border-border rounded-2xl p-8 text-center shadow-xl space-y-6">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-3xl flex items-center justify-center mx-auto">
            {owner.status === 'PENDING' ? '⏳' : '⛔'}
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-text-primary">
              {owner.status === 'PENDING'
                ? 'Account Pending Approval'
                : 'Registration Rejected'}
            </h2>
            <p className="text-sm text-text-secondary leading-relaxed">
              {owner.status === 'PENDING'
                ? 'Your turf owner account is currently awaiting administrative approval. Head to your dashboard to send or track your approval request.'
                : 'Your turf owner registration has been reviewed and rejected by the platform administrator. Please contact support for further inquiries.'}
            </p>
          </div>

          <div className="pt-4 border-t border-border flex flex-col gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full py-2.5 px-4 rounded-xl bg-accent text-black text-sm font-bold hover:bg-[#1aff88] transition-all cursor-pointer"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => logout()}
              className="w-full py-2.5 px-4 rounded-xl bg-surface border border-border hover:border-text-secondary text-sm font-semibold text-text-primary transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
