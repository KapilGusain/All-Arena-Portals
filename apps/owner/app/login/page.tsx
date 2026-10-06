'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

export default function OwnerLoginPage() {
  const router = useRouter();
  const { login } = useOwnerAuth();
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!phone.trim() && !email.trim()) {
      setError('Please provide a phone number or email address');
      return;
    }

    try {
      setLoading(true);
      await login(phone.trim(), email.trim() || undefined, name.trim() || undefined);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    try {
      setLoading(true);
      await login('9876543210', 'owner@arena.com', 'Demo Turf Owner');
      router.push('/dashboard');
    } catch {
      setError('Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-base p-4">
      <div className="w-full max-w-md bg-card border border-border rounded-xl p-6 md:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-accent/10 border border-accent/30 text-accent text-2xl font-bold mb-3">
            🏟️
          </div>
          <h1 className="text-2xl font-display font-extrabold text-white">
            TURF Owner Portal
          </h1>
          <p className="text-xs text-text-muted mt-1">
            Log in to manage your grounds, bookings, slot schedules &amp; earnings.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Owner Name
            </label>
            <input
              type="text"
              placeholder="e.g. Vikram Singh"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Email Address <span className="text-text-muted">(Optional)</span>
            </label>
            <input
              type="email"
              placeholder="e.g. vikram@greenarena.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-lg transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Logging in...' : 'Enter Dashboard →'}
          </button>
        </form>

        <div className="relative my-6 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border"></div>
          </div>
          <span className="relative bg-card px-3 text-[11px] text-text-muted">
            Quick Test
          </span>
        </div>

        <button
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full bg-elevated border border-border/80 hover:border-accent/40 text-text-secondary hover:text-white text-xs font-medium py-2.5 px-4 rounded-lg transition-all duration-200 cursor-pointer"
        >
          ⚡ Instant Demo Owner Login
        </button>
      </div>
    </div>
  );
}
