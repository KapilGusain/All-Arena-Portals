'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

export default function OwnerAuthGuard({ children }: { children: React.ReactNode }) {
  const { owner, loading } = useOwnerAuth();
  const router = useRouter();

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

  return <>{children}</>;
}
