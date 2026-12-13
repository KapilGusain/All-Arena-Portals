'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOwnerAuth } from '@/lib/auth-context';
import HelpSupportButton from '@/components/HelpSupportButton';
import Image from 'next/image';

type LoginMode = 'password' | 'otp';
type OtpStep = 'email' | 'code';

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: '' };
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 1) return { score: s, label: 'Weak', color: '#ff5252' };
  if (s <= 2) return { score: s, label: 'Fair', color: '#ffb300' };
  if (s <= 3) return { score: s, label: 'Good', color: '#64b5f6' };
  return { score: s, label: 'Strong', color: '#FF5A5F' };
}

export default function OwnerLoginPage() {
  const router = useRouter();
  const { owner, loading: authLoading, loginWithPassword, sendOtp, verifyOtp } = useOwnerAuth();

  useEffect(() => {
    if (!authLoading && owner) router.replace('/dashboard');
  }, [owner, authLoading, router]);

  //  Mode / step 
  const [mode, setMode] = useState<LoginMode>('password');
  const [otpStep, setOtpStep] = useState<OtpStep>('email');

  //  Password mode 
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  //  OTP mode 
  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  //  UI state 
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  //  Password login
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) { setError('Please enter your email and password'); return; }
    try {
      setLoading(true);
      await loginWithPassword(email.trim().toLowerCase(), password);
      router.replace('/dashboard');
    } catch (err: any) {
      if (err.notFound) {
        setError('No account found with this email. Please register first.');
      } else if (err.useOtp) {
        setError('This account was created before passwords were introduced. Please use OTP Login.');
        setTimeout(() => switchMode('otp'), 1800);
      } else {
        setError(err.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  //  OTP: send
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(''); setSuccessMsg('');
    const clean = otpEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) { setError('Please enter a valid email address'); return; }
    try {
      setLoading(true);
      const res = await sendOtp(clean);
      setOtpStep('code');
      setCooldown(res.cooldownSeconds || 60);
      setSuccessMsg(`Verification code sent to ${clean}`);
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      if (err.notFound) setError('No account found. Please register first.');
      else setError(err.message || 'Failed to send code.');
      if (err.retryAfter) setCooldown(err.retryAfter);
      if (err.locked) setIsLocked(true);
    } finally {
      setLoading(false);
    }
  };

  //  OTP: verify 
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter the full 6-digit code'); return; }
    try {
      setLoading(true);
      await verifyOtp(otpEmail.trim().toLowerCase(), code);
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  //  OTP input helpers 
  const handleOtpChange = (i: number, val: string) => {
    const ch = val.replace(/\D/g, '').slice(-1);
    const u = [...otp]; u[i] = ch; setOtp(u);
    if (ch && i < 5) otpRefs.current[i + 1]?.focus();
  };
  const handleOtpKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus();
  };
  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const p = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!p) return;
    const u = [...otp];
    for (let i = 0; i < 6; i++) u[i] = p[i] || '';
    setOtp(u);
    otpRefs.current[Math.min(5, p.length)]?.focus();
  };

  const switchMode = (m: LoginMode) => {
    setMode(m); setError(''); setSuccessMsg('');
    setOtp(['', '', '', '', '', '']); setOtpStep('email');
    if (m === 'otp') setOtpEmail(email);
  };

  return (
    <div className="min-h-screen flex flex-col bg-base">
      <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src="/allArena-logo.png"
            alt="AllArena"
            width={32}
            height={32}
            className="w-8 h-8 object-contain shrink-0"
            priority
          />
          <div>
            <div className="font-display font-bold text-text-primary text-sm leading-none">AllArena</div>
            <div className="text-[10px] text-text-secondary tracking-wider uppercase mt-0.5">Owner Portal</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <HelpSupportButton compact />
          <Link
            href="/register"
            className="bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-white text-xs font-bold py-1.5 px-3 rounded-full transition-all duration-200 no-underline"
          >
            Register
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-card border border-border rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
            {/* Glow */}
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-accent/15 rounded-full blur-2xl pointer-events-none" />

            {/* Header */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/10 border border-accent/30 text-3xl mb-3 shadow-[0_0_20px_var(--color-accent-glow)]">
                {mode === 'password' ? '🔑' : otpStep === 'email' ? '📧' : '📩'}
              </div>
              <h1 className="text-2xl font-display font-extrabold text-white">
                {mode === 'password' ? 'Owner Sign In' : otpStep === 'email' ? 'OTP Login' : 'Verify Email'}
              </h1>
              <p className="text-xs text-text-secondary mt-1">
                {mode === 'password'
                  ? 'Sign in to your AllArena Owner Portal'
                  : otpStep === 'email'
                    ? 'Enter your email to receive a one-time code'
                    : `Code sent to ${otpEmail}`}
              </p>
            </div>

            {/* Mode tabs */}
            <div className="flex rounded-xl overflow-hidden border border-border mb-5">
              {(['password', 'otp'] as LoginMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`flex-1 py-2.5 text-xs font-bold transition-colors ${mode === m ? 'bg-accent text-white' : 'bg-elevated text-text-secondary hover:text-white'
                    }`}
                >
                  {m === 'password' ? '🔑 Password' : '📩 OTP Login'}
                </button>
              ))}
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-start gap-2">
                <span className="shrink-0">⚠️</span>
                <span>
                  {error}
                  {error.includes('register first') && (
                    <Link href="/register" className="ml-1 underline font-bold text-accent">Register →</Link>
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

            {/*  PASSWORD MODE*/}
            {mode === 'password' && (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-accent">*</span>
                  </label>
                  <input
                    type="email" placeholder="you@example.com" value={email}
                    onChange={(e) => setEmail(e.target.value)} required
                    className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Password <span className="text-accent">*</span>
                    </label>
                    <button type="button" onClick={() => switchMode('otp')}
                      className="text-[11px] text-accent hover:underline font-semibold">
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'} placeholder="Your password" value={password}
                      onChange={(e) => setPassword(e.target.value)} required
                      className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                    />
                    <button type="button" onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white text-sm">
                      {showPassword ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                      Signing In...
                    </span>
                  ) : 'Enter Dashboard →'}
                </button>
                <p className="text-center text-xs text-text-secondary pt-1">
                  Don&apos;t have an account?{' '}
                  <Link href="/register" className="text-accent font-bold hover:underline">Register here</Link>
                </p>
              </form>
            )}

            {/*  OTP: EMAIL STEP */}
            {mode === 'otp' && otpStep === 'email' && (
              <form onSubmit={handleSendOtp} className="space-y-4 animate-fade-in">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-accent">*</span>
                  </label>
                  <input
                    type="email" placeholder="you@example.com" value={otpEmail}
                    onChange={(e) => setOtpEmail(e.target.value)} required
                    className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                  />
                </div>
                <div className="bg-elevated/60 border border-border/60 rounded-xl p-3 text-[11px] text-text-secondary flex items-start gap-2">
                  <span className="text-accent shrink-0">🛡️</span>
                  <span>OTP login is available for <strong>existing accounts</strong> (legacy or forgot password). New owners must <Link href="/register" className="text-accent hover:underline font-bold">register</Link>.</span>
                </div>
                <button type="submit" disabled={loading || isLocked}
                  className="w-full bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                      Sending Code...
                    </span>
                  ) : isLocked ? 'Daily Limit Reached 🔒' : 'Send OTP Code ⚡'}
                </button>
                <p className="text-center text-xs text-text-secondary">
                  Don&apos;t have an account?{' '}
                  <Link href="/register" className="text-accent font-bold hover:underline">Register here</Link>
                </p>
              </form>
            )}

            {/*  OTP: CODE STEP  */}
            {mode === 'otp' && otpStep === 'code' && (
              <form onSubmit={handleVerifyOtp} className="space-y-5 animate-fade-in">
                <div className="flex items-center justify-between bg-elevated border border-border/80 rounded-xl p-3 text-xs">
                  <div className="truncate pr-2">
                    <span className="text-text-secondary block text-[10px] uppercase font-bold">Code sent to:</span>
                    <span className="font-semibold text-white">{otpEmail}</span>
                  </div>
                  <button type="button" onClick={() => { setOtpStep('email'); setOtp(['', '', '', '', '', '']); setError(''); }}
                    className="text-accent font-bold text-xs hover:underline shrink-0">Change</button>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2 text-center">
                    Enter 6-Digit Code
                  </label>
                  <div className="flex justify-between gap-1.5 md:gap-2" onPaste={handleOtpPaste}>
                    {otp.map((d, i) => (
                      <input key={i} ref={(el) => { otpRefs.current[i] = el; }}
                        type="text" inputMode="numeric" maxLength={1} value={d}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKey(i, e)}
                        className="w-11 h-13 md:w-12 md:h-14 text-center bg-elevated border-2 border-border focus:border-accent rounded-xl text-xl font-bold font-mono text-white outline-none transition-all focus:shadow-[0_0_12px_rgba(255,90,95,0.3)]"
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-text-secondary mt-2 text-center">⏰ Expires in 5 minutes</p>
                </div>
                <button type="submit" disabled={loading || otp.join('').length < 6}
                  className="w-full bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                      Verifying...
                    </span>
                  ) : 'Verify & Sign In →'}
                </button>
                <div className="text-center pt-2 border-t border-border/40">
                  {cooldown > 0 ? (
                    <span className="text-xs text-text-secondary">Resend in <strong className="text-accent font-mono">{cooldown}s</strong></span>
                  ) : isLocked ? (
                    <span className="text-xs text-red-400 font-semibold">Daily limit reached. Try again tomorrow.</span>
                  ) : (
                    <button type="button" onClick={() => handleSendOtp()} disabled={loading}
                      className="text-xs text-accent font-bold hover:underline cursor-pointer">
                      Didn&apos;t get it? Resend
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          <p className="text-center text-[11px] text-text-secondary mt-4">
            AllArena Owner Portal · Secure access for venue managers
          </p>
        </div>
      </div>
    </div>
  );
}
