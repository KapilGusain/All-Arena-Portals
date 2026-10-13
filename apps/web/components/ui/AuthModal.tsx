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
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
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

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, '');

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    try {
      setLoading(true);
      const res = await sendOtp(cleanEmail, cleanPhone, name.trim() || undefined);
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
      await verifyOtp(email.trim().toLowerCase(), otp.trim(), phone.replace(/\D/g, ''), name.trim() || undefined);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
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
          <p className="text-xs text-text-muted mt-1">
            {step === 1
              ? 'Enter email & mobile number to receive a secure login code.'
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-center gap-2">
            <span>⚠️</span> {error}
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
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Mobile Number <span className="text-accent">*</span>
              </label>
              <input
                type="tel"
                placeholder="10-digit mobile number"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-[#0d1117] border border-border rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Full Name <span className="text-text-muted lowercase">(optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Rahul Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#0d1117] border border-border rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Sending Code...' : 'Send Verification Code ⚡'}
            </button>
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
              <div className="text-[11px] text-text-muted text-center mt-1.5">
                Code expires in 5 minutes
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
                onClick={() => setStep(1)}
                className="text-text-muted hover:text-white"
              >
                ← Edit Details
              </button>
              {cooldown > 0 ? (
                <span className="text-text-muted">Resend in <strong className="text-accent">{cooldown}s</strong></span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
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

