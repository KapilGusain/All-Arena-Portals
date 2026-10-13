'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import Navbar from '@/components/ui/Navbar';

// ─────────────────────────────────────────────────────────────────────────────
// Password strength
// ─────────────────────────────────────────────────────────────────────────────

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (pw.length === 0) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score, label: 'Weak', color: '#ff5252' };
  if (score <= 2) return { score, label: 'Fair', color: '#ffb300' };
  if (score <= 3) return { score, label: 'Good', color: '#64b5f6' };
  return { score, label: 'Strong', color: '#00e676' };
}

// ─────────────────────────────────────────────────────────────────────────────
// RegisterForm
// ─────────────────────────────────────────────────────────────────────────────

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  const { user, register, verifyRegistrationOtp, sendOtp } = useAuth();

  useEffect(() => {
    if (user) router.replace(redirectPath);
  }, [user, redirectPath, router]);

  // ── Step 1 fields ──────────────────────────────────────────────────────────
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // ── Step 2 (OTP) ───────────────────────────────────────────────────────────
  const [step, setStep] = useState<1 | 2>(1);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const pwStrength = getPasswordStrength(password);

  // ── Submit Step 1: register ────────────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) { setError('Full name is required'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Please enter a valid email address'); return; }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) { setError('Please enter a valid 10-digit phone number'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }

    try {
      setLoading(true);
      await register(name.trim(), email.trim().toLowerCase(), cleanPhone, password);
      setStep(2);
      setCooldown(60);
      setSuccessMsg(`Verification code sent to ${email.trim().toLowerCase()}`);
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ─────────────────────────────────────────────────────────────
  const handleResend = async () => {
    setError('');
    setSuccessMsg('');
    try {
      setLoading(true);
      const res = await sendOtp(email.trim().toLowerCase());
      setCooldown(res.cooldownSeconds || 60);
      setSuccessMsg('New verification code sent!');
    } catch (err: any) {
      setError(err.message || 'Failed to resend.');
      if (err.retryAfter) setCooldown(err.retryAfter);
      if (err.locked) setIsLocked(true);
    } finally {
      setLoading(false);
    }
  };

  // ── Submit Step 2: verify OTP ──────────────────────────────────────────────
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter the full 6-digit code'); return; }
    try {
      setLoading(true);
      await verifyRegistrationOtp(email.trim().toLowerCase(), code);
      router.replace(redirectPath);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please check the code.');
    } finally {
      setLoading(false);
    }
  };

  // ── OTP input helpers ──────────────────────────────────────────────────────
  const handleOtpChange = (i: number, val: string) => {
    const ch = val.replace(/\D/g, '').slice(-1);
    const updated = [...otp]; updated[i] = ch; setOtp(updated);
    if (ch && i < 5) otpRefs.current[i + 1]?.focus();
  };
  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus();
  };
  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const updated = [...otp];
    for (let i = 0; i < 6; i++) updated[i] = pasted[i] || '';
    setOtp(updated);
    otpRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 max-w-md mx-auto animate-fade-in">
      <div className="w-full bg-card border border-border rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
        {/* Glow */}
        <div className="absolute -top-12 -left-12 w-40 h-40 bg-accent/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-13 h-13 rounded-2xl bg-accent/10 border border-accent/30 text-accent flex items-center justify-center text-2xl mx-auto mb-3 shadow-[0_0_20px_var(--color-accent-glow)]">
            {step === 1 ? '🏆' : '📩'}
          </div>
          <h1 className="font-display text-2xl font-black text-white">
            {step === 1 ? 'Create Your Account' : 'Verify Your Email'}
          </h1>
          <p className="text-xs text-text-muted mt-1 leading-relaxed">
            {step === 1
              ? 'Join TURF — book premium sports grounds in seconds'
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {/* Progress steps */}
        <div className="flex items-center gap-2 mb-5">
          <div className={`h-1.5 flex-1 rounded-full transition-colors ${step >= 1 ? 'bg-accent' : 'bg-border'}`} />
          <div className={`h-1.5 flex-1 rounded-full transition-colors ${step >= 2 ? 'bg-accent' : 'bg-border'}`} />
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3.5 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-start gap-2.5 animate-shake">
            <span className="text-sm shrink-0">⚠️</span>
            <span className="leading-snug">
              {error}
              {(error.includes('already exists') || error.includes('login instead')) && (
                <>
                  {' '}
                  <Link href="/login" className="underline font-bold text-accent ml-1">Go to Login →</Link>
                </>
              )}
            </span>
          </div>
        )}

        {/* Success */}
        {successMsg && (
          <div className="mb-4 p-3 bg-accent/10 border border-accent/30 rounded-xl text-accent text-xs flex items-center gap-2">
            <span>✓</span> {successMsg}
          </div>
        )}

        {/* ═══ STEP 1: Registration Form ═══════════════════════════════════════ */}
        {step === 1 && (
          <form onSubmit={handleRegister} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Full Name <span className="text-accent">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Email Address <span className="text-accent">*</span>
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Mobile Number <span className="text-accent">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-xs font-bold text-text-muted pointer-events-none">+91</span>
                <input
                  type="tel"
                  placeholder="10-digit number"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  required
                  className="w-full bg-elevated border border-border rounded-xl pl-12 pr-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted font-mono"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Password <span className="text-accent">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white text-sm"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
              {/* Password strength bar */}
              {password.length > 0 && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div
                        key={n}
                        className="h-1 flex-1 rounded-full transition-all duration-300"
                        style={{ backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)' }}
                      />
                    ))}
                  </div>
                  <p className="text-[11px]" style={{ color: pwStrength.color }}>
                    {pwStrength.label}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Confirm Password <span className="text-accent">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className={`w-full bg-elevated border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted ${
                    confirmPassword && confirmPassword !== password ? 'border-danger' : 'border-border'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white text-sm"
                >
                  {showConfirm ? '🙈' : '👁️'}
                </button>
              </div>
              {confirmPassword && confirmPassword !== password && (
                <p className="text-[11px] text-danger mt-1">Passwords do not match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-black py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Creating Account...
                </span>
              ) : (
                'Create Account & Verify Email →'
              )}
            </button>

            <p className="text-center text-xs text-text-muted pt-1">
              Already have an account?{' '}
              <Link
                href={`/login${redirectPath !== '/' ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`}
                className="text-accent font-bold hover:underline"
              >
                Sign In
              </Link>
            </p>
          </form>
        )}

        {/* ═══ STEP 2: OTP Verify ══════════════════════════════════════════════ */}
        {step === 2 && (
          <form onSubmit={handleVerify} className="space-y-5 animate-fade-in">
            {/* Email banner */}
            <div className="flex items-center justify-between bg-elevated border border-border/80 rounded-xl p-3 text-xs">
              <div className="truncate pr-2">
                <span className="text-text-muted block text-[10px] uppercase font-bold">Code sent to:</span>
                <span className="font-semibold text-white truncate">{email}</span>
              </div>
              <button
                type="button"
                onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); setError(''); }}
                className="text-accent font-bold text-xs hover:underline shrink-0"
              >
                Change
              </button>
            </div>

            {/* 6-digit inputs */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2 text-center">
                Enter 6-Digit Verification Code
              </label>
              <div className="flex justify-between gap-1.5 md:gap-2" onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    className="w-11 h-13 md:w-12 md:h-14 text-center bg-elevated border-2 border-border focus:border-accent rounded-xl text-xl font-bold font-mono text-white outline-none transition-all focus:shadow-[0_0_12px_rgba(0,230,118,0.3)]"
                  />
                ))}
              </div>
              <p className="text-[11px] text-text-muted mt-2 text-center">⏰ Code expires in 5 minutes</p>
            </div>

            <button
              type="submit"
              disabled={loading || otp.join('').length < 6}
              className="w-full bg-accent hover:bg-[#1aff88] text-black font-display font-black py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Verifying...
                </span>
              ) : (
                'Verify & Activate Account ✓'
              )}
            </button>

            {/* Resend */}
            <div className="text-center pt-2 border-t border-border/40">
              {cooldown > 0 ? (
                <div className="text-xs text-text-muted">
                  Resend in <strong className="text-accent font-mono">{cooldown}s</strong>
                </div>
              ) : isLocked ? (
                <div className="text-xs text-danger font-semibold">Daily limit reached. Try again tomorrow.</div>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading}
                  className="text-xs text-accent font-bold hover:underline cursor-pointer"
                >
                  Didn&apos;t get the code? Resend
                </button>
              )}
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-border/60 text-center text-xs text-text-muted">
          Need help? Contact <span className="text-text-primary font-semibold">support@turf.com</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function RegisterPage() {
  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0d0f14d9] backdrop-blur-lg border-b border-border py-3 px-4 flex items-center justify-between">
        <Link href="/" className="font-display font-black text-lg text-white flex items-center gap-2">
          <span>⚽</span> TURF
        </Link>
        <Link href="/login" className="text-xs text-text-muted hover:text-white">
          Already registered? Sign In
        </Link>
      </header>

      <main className="pb-24">
        <Suspense fallback={<div className="p-8 text-center text-text-muted">Loading registration...</div>}>
          <RegisterForm />
        </Suspense>
      </main>

      <Navbar />
    </>
  );
}
