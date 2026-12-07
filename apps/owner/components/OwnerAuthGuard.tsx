'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

// Pages that require an APPROVED turf
const TURF_REQUIRED_PATHS = ['/my-turf', '/slots', '/bookings', '/earnings'];

export default function OwnerAuthGuard({ children }: { children: React.ReactNode }) {
  const { owner, loading, logout } = useOwnerAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !owner) {
      router.replace('/login');
    }
  }, [owner, loading, router]);

  if (loading || !owner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base text-text-secondary text-sm">
        <div className="flex items-center gap-2.5">
          <span className="w-4 h-4 rounded-full border-2 border-border border-t-accent animate-spin" aria-hidden="true" />
          <span>{loading ? 'Loading portal…' : 'Redirecting to sign in…'}</span>
        </div>
      </div>
    );
  }

  // Check if the current page requires an approved turf or owner
  const requiresTurf = TURF_REQUIRED_PATHS.some((p) => pathname.startsWith(p));

  if (requiresTurf) {
    const turfs = owner.turfs ?? [];
    const hasApprovedTurf = turfs.some((t) => t.approvalStatus === 'APPROVED');
    const turf = turfs[0];
    const turfApprovalStatus = turf?.approvalStatus;
    const isApproved = owner.status === 'APPROVED' && hasApprovedTurf;

    if (!isApproved) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-base px-4 py-12">
          <div className="max-w-md w-full bg-elevated border border-border rounded-2xl p-8 text-center shadow-xl space-y-6">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-3xl flex items-center justify-center mx-auto">
              {!turf ? '🏟️' : turfApprovalStatus === 'PENDING_REVIEW' ? '⏳' : '⛔'}
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-text-primary">
                {!turf
                  ? 'No Arena Set Up Yet'
                  : turfApprovalStatus === 'PENDING_REVIEW'
                  ? 'Arena Under Review'
                  : 'Registration Rejected'}
              </h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                {!turf
                  ? 'You need to set up and register your arena before you can manage it.'
                  : turfApprovalStatus === 'PENDING_REVIEW'
                  ? "Your arena registration is currently under review by the admin. You'll be notified once approved."
                  : 'Your arena registration was rejected. Please edit your details and resubmit.'}
              </p>
            </div>

            <div className="pt-4 border-t border-border flex flex-col gap-3">
              <button
                onClick={() => router.push('/dashboard')}
                className="w-full py-2.5 px-4 rounded-xl bg-accent text-white text-sm font-bold hover:bg-[#FF7A7F] transition-all cursor-pointer"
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
  }

  return <>{children}</>;
}
