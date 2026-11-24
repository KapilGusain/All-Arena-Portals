'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const { sendOtp, verifyOtp } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  if (!isOpen) return null;

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    try {
      setLoading(true);
      const res = await sendOtp(cleanEmail);
      setStep(2);
      setCooldown(res.cooldownSeconds || 60);
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (otp.trim().length < 6) {
      setError('Please enter the 6-digit verification code');
      return;
    }

    try {
      setLoading(true);
      await verifyOtp(email.trim().toLowerCase(), otp.trim());
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-[#161b22] border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-text-secondary hover:text-white text-xl font-bold p-1 cursor-pointer"
          aria-label="Close"
        >
          ✕
        </button>

        <div className="mb-5">
          <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
            <span>⚡</span> {step === 1 ? 'Player Sign In' : 'Verify Email'}
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            {step === 1
              ? 'Enter your registered email to receive a secure login code.'
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-start gap-2">
            <span className="shrink-0">⚠️</span>
            <span>
              {error}
              {(error.toLowerCase().includes('register') || error.toLowerCase().includes('no account')) && (
                <a
                  href="/register"
                  onClick={onClose}
                  className="ml-1 text-accent font-semibold underline underline-offset-2"
                >
                  Register here →
                </a>
              )}
            </span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleSendOtp} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Email Address <span className="text-accent">*</span>
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#0d1117] border border-border rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
                required
                autoFocus
              />
              <p className="text-[11px] text-text-secondary mt-1.5">
                Must have an existing account. <a href="/register" onClick={onClose} className="text-accent hover:underline">New here? Register →</a>
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Sending Code...' : 'Send Verification Code ⚡'}
            </button>

            <p className="text-center text-xs text-text-secondary pt-1">
              Prefer password login?{' '}
              <a
                href="/login"
                onClick={onClose}
                className="text-accent font-semibold hover:underline"
              >
                Sign in with password →
              </a>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1.5 text-center">
                Enter 6-Digit Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center bg-[#0d1117] border-2 border-border focus:border-accent rounded-xl py-3 text-2xl font-mono font-bold text-white tracking-[0.4em] focus:outline-none"
                autoFocus
                required
              />
              <div className="text-[11px] text-text-secondary text-center mt-1.5">
                Code expires in 2 minutes
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Verify & Continue →'}
            </button>

            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                onClick={() => { setStep(1); setOtp(''); setError(''); }}
                className="text-text-secondary hover:text-white"
              >
                ← Change Email
              </button>
              {cooldown > 0 ? (
                <span className="text-text-secondary">Resend in <strong className="text-accent">{cooldown}s</strong></span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSendOtp()}
                  className="text-accent font-bold hover:underline"
                >
                  Resend Code
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

