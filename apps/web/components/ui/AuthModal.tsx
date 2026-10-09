'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!phone.trim() || phone.trim().length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    try {
      setLoading(true);
      await login(phone.trim(), name.trim() || undefined, email.trim() || undefined);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-[#161b22] border border-border rounded-xl w-full max-w-md p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-text-secondary hover:text-white text-xl font-bold p-1"
          aria-label="Close"
        >
          ✕
        </button>

        <div className="mb-6">
          <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
            <span>⚡</span> Login / Register
          </h2>
          <p className="text-xs text-text-muted mt-1">
            Enter your details to manage bookings and get instant updates.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-lg text-danger text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Full Name
            </label>
            <input
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#0d1117] border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#0d1117] border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Email Address <span className="text-text-muted">(Optional)</span>
            </label>
            <input
              type="email"
              placeholder="e.g. rahul@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0d1117] border border-border rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-lg transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Continue to TURF →'}
          </button>
        </form>

        <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs text-text-muted">
          <a href="/login" className="hover:text-accent font-medium">Full Login Page</a>
          <span>·</span>
          <a href="/register" className="hover:text-accent font-medium">Full Register Page</a>
        </div>
      </div>
    </div>
  );
}
