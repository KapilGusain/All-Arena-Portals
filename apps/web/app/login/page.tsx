'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import Navbar from '@/components/ui/Navbar';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type LoginMode = 'password' | 'otp';
type OtpStep = 'email' | 'code';

// ─────────────────────────────────────────────────────────────────────────────
// LoginForm (wrapped in Suspense so useSearchParams works)
// ─────────────────────────────────────────────────────────────────────────────

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  const { user, loginWithPassword, sendOtp, verifyOtp } = useAuth();

  // Redirect if already logged in
  useEffect(() => {
    if (user) router.replace(redirectPath);
  }, [user, redirectPath, router]);

  // ── State ──────────────────────────────────────────────────────────────────
  const [mode, setMode] = useState<LoginMode>('password');
  const [otpStep, setOtpStep] = useState<OtpStep>('email');

  // Password mode fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP mode fields
  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  // ── Password login ─────────────────────────────────────────────────────────
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password');
      return;
    }
    try {
      setLoading(true);
      await loginWithPassword(email.trim().toLowerCase(), password);
      router.replace(redirectPath);
    } catch (err: any) {
      if (err.notFound) {
        setError('No account found with this email. Please register first.');
      } else if (err.useOtp) {
        setError('This account uses OTP login. Please use "Login via OTP" below.');
      } else {
        setError(err.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ── OTP: send code ─────────────────────────────────────────────────────────
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = otpEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    try {
      setLoading(true);
      const res = await sendOtp(cleanEmail);
      setOtpStep('code');
      setCooldown(res.cooldownSeconds || 60);
      setSuccessMsg(`Verification code sent to ${cleanEmail}`);
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      setError(err.message || 'Failed to send code. Try again.');
      if (err.retryAfter) setCooldown(err.retryAfter);
      if (err.locked) setIsLocked(true);
    } finally {
      setLoading(false);
    }
  };

  // ── OTP: verify code ───────────────────────────────────────────────────────
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter the full 6-digit code'); return; }
    try {
      setLoading(true);
      await verifyOtp(otpEmail.trim().toLowerCase(), code);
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

  // ── Switch mode helper ─────────────────────────────────────────────────────
  const switchMode = (m: LoginMode) => {
    setMode(m);
    setError('');
    setSuccessMsg('');
    setOtp(['', '', '', '', '', '']);
    setOtpStep('email');
    setOtpEmail(email); // pre-fill OTP email from password mode
  };

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 max-w-md mx-auto animate-fade-in">
      <div className="w-full bg-card border border-border rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-accent/15 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-13 h-13 rounded-2xl bg-accent/10 border border-accent/30 text-accent flex items-center justify-center text-2xl mx-auto mb-3 shadow-[0_0_20px_var(--color-accent-glow)]">
            {mode === 'password' ? '🔑' : otpStep === 'email' ? '📧' : '📩'}
          </div>
          <h1 className="font-display text-2xl font-black text-white">
            {mode === 'password' ? 'Welcome Back' : otpStep === 'email' ? 'OTP Login' : 'Check Your Email'}
          </h1>
          <p className="text-xs text-text-muted mt-1 leading-relaxed">
            {mode === 'password'
              ? 'Sign in with your email and password'
              : otpStep === 'email'
              ? 'Enter your email — we will send a one-time code'
              : `Enter the 6-digit code sent to ${otpEmail}`}
          </p>
        </div>

        {/* Mode tabs */}
        <div className="flex rounded-xl overflow-hidden border border-border mb-5">
          <button
            type="button"
            onClick={() => switchMode('password')}
            className={`flex-1 py-2 text-xs font-bold transition-colors ${
              mode === 'password' ? 'bg-accent text-black' : 'bg-elevated text-text-muted hover:text-white'
            }`}
          >
            🔑 Password
          </button>
          <button
            type="button"
            onClick={() => switchMode('otp')}
            className={`flex-1 py-2 text-xs font-bold transition-colors ${
              mode === 'otp' ? 'bg-accent text-black' : 'bg-elevated text-text-muted hover:text-white'
            }`}
          >
            📩 OTP Login
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3.5 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs flex items-start gap-2.5 animate-shake">
            <span className="text-sm shrink-0">⚠️</span>
            <span className="leading-snug">
              {error}
              {error.includes('register first') && (
                <>
                  {' '}
                  <Link href={`/register${redirectPath !== '/' ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`} className="underline font-bold text-accent ml-1">
                    Register →
                  </Link>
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

        {/* ═══ PASSWORD MODE ═══════════════════════════════════════════════════ */}
        {mode === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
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

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Password <span className="text-accent">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('otp')}
                  className="text-[11px] text-accent hover:underline font-semibold"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Your password"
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
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-black py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer"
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

            <p className="text-center text-xs text-text-muted pt-2">
              Don&apos;t have an account?{' '}
              <Link
                href={`/register${redirectPath !== '/' ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`}
                className="text-accent font-bold hover:underline"
              >
                Create one free
              </Link>
            </p>
          </form>
        )}

        {/* ═══ OTP MODE ════════════════════════════════════════════════════════ */}
        {mode === 'otp' && otpStep === 'email' && (
          <form onSubmit={handleSendOtp} className="space-y-4 animate-fade-in">
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                Email Address <span className="text-accent">*</span>
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={otpEmail}
                onChange={(e) => setOtpEmail(e.target.value)}
                required
                className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
              />
            </div>

            <div className="bg-elevated/60 border border-border/60 rounded-xl p-3 text-[11px] text-text-secondary flex items-start gap-2">
              <span className="text-accent shrink-0">🛡️</span>
              <span>Protected with <strong>60s throttling</strong> and <strong>3 requests/day limit</strong>.</span>
            </div>

            <button
              type="submit"
              disabled={loading || isLocked}
              className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-black py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_var(--color-accent-glow)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Sending Code...
                </span>
              ) : isLocked ? (
                'Daily Limit Reached (3/3) 🔒'
              ) : (
                'Send OTP Code ⚡'
              )}
            </button>

            <p className="text-center text-xs text-text-muted">
              Don&apos;t have an account?{' '}
              <Link
                href={`/register${redirectPath !== '/' ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`}
                className="text-accent font-bold hover:underline"
              >
                Register first
              </Link>
            </p>
          </form>
        )}

        {mode === 'otp' && otpStep === 'code' && (
          <form onSubmit={handleVerifyOtp} className="space-y-5 animate-fade-in">
            {/* Target banner */}
            <div className="flex items-center justify-between bg-elevated border border-border/80 rounded-xl p-3 text-xs">
              <div className="truncate pr-2">
                <span className="text-text-muted block text-[10px] uppercase font-bold">Code sent to:</span>
                <span className="font-semibold text-white truncate">{otpEmail}</span>
              </div>
              <button
                type="button"
                onClick={() => { setOtpStep('email'); setOtp(['', '', '', '', '', '']); setError(''); }}
                className="text-accent font-bold text-xs hover:underline shrink-0"
              >
                Change
              </button>
            </div>

            {/* 6-digit inputs */}
            <div>
              <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2 text-center">
                Enter 6-Digit Code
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
                'Verify & Sign In →'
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
                  onClick={() => handleSendOtp()}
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
        <Suspense fallback={<div className="p-8 text-center text-text-muted">Loading authentication...</div>}>
          <LoginForm />
        </Suspense>
      </main>

      <Navbar />
    </>
  );
}
