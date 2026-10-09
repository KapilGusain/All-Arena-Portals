'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import Navbar from '@/components/ui/Navbar';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone.length < 10) {
      setError('Please enter a valid 10-digit mobile phone number');
      return;
    }

    try {
      setLoading(true);
      await login(cleanedPhone, name.trim() || undefined);
      router.push(redirectPath);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 max-w-md mx-auto animate-fade-in">
      <div className="w-full bg-card border border-border rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/30 text-accent flex items-center justify-center text-2xl mx-auto mb-3">
            ⚡
          </div>
          <h1 className="font-display text-2xl font-black text-white">Player Sign In</h1>
          <p className="text-xs text-text-muted mt-1">
            Sign in with your mobile number to view &amp; confirm bookings.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-center gap-2">
            <span>⚠️</span> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Phone Number <span className="text-accent">*</span>
            </label>
            <input
              type="tel"
              placeholder="10-digit mobile number"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              required
              className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Name <span className="text-text-muted lowercase">(optional if registered)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                Signing In...
              </span>
            ) : (
              'Sign In →'
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-border/60 text-center text-xs text-text-muted">
          New player?{' '}
          <Link
            href={redirectPath !== '/' ? `/register?redirect=${encodeURIComponent(redirectPath)}` : '/register'}
            className="text-accent font-semibold hover:underline"
          >
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0d0f14d9] backdrop-blur-lg border-b border-border py-3 px-4 flex items-center justify-between">
        <Link href="/" className="font-display font-black text-lg text-white flex items-center gap-2">
          <span>⚽</span> TURF
        </Link>
        <Link href="/" className="text-xs text-text-muted hover:text-white">
          Back to Home
        </Link>
      </header>

      <main className="pb-24">
        <Suspense fallback={<div className="p-8 text-center text-text-muted">Loading...</div>}>
          <LoginForm />
        </Suspense>
      </main>

      <Navbar />
    </>
  );
}
