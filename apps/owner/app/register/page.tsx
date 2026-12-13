'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOwnerAuth } from '@/lib/auth-context';
import HelpSupportButton from '@/components/HelpSupportButton';
import Image from 'next/image';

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

export default function OwnerRegisterPage() {
  const router = useRouter();
  const { owner, loading: authLoading, register, verifyRegistrationOtp, sendOtp } = useOwnerAuth();

  // Step-2 OTP
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (!authLoading && owner && step === 1) router.replace('/dashboard');
  }, [owner, authLoading, step, router]);

  //  Step-1 fields 
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // UI state 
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

  const pwStrength = getPasswordStrength(password);

  // Submit Step-1 
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Full name is required'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Please enter a valid email address'); return; }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) { setError('Please enter a valid 10-digit phone number'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirmPw) { setError('Passwords do not match'); return; }
    try {
      setLoading(true);
      await register(name.trim(), email.trim().toLowerCase(), cleanPhone, password);
      setStep(2);
      setCooldown(60);
      setSuccessMsg(`Verification code sent to ${email.trim().toLowerCase()}`);
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  //  Resend 
  const handleResend = async () => {
    setError(''); setSuccessMsg('');
    try {
      setLoading(true);
      const res = await sendOtp(email.trim().toLowerCase());
      setCooldown(res.cooldownSeconds || 60);
      setSuccessMsg('New code sent!');
    } catch (err: any) {
      setError(err.message || 'Failed to resend.');
      if (err.retryAfter) setCooldown(err.retryAfter);
      if (err.locked) setIsLocked(true);
    } finally {
      setLoading(false);
    }
  };

  //  Verify OTP 
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter the full 6-digit code'); return; }
    try {
      setLoading(true);
      const session = await verifyRegistrationOtp(email.trim().toLowerCase(), code);
      // Navigate to dashboard where owner can click "Set Up Your Turf"
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  //  OTP helpers 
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
            href="/login"
            className="bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-white text-xs font-bold py-1.5 px-3 rounded-full transition-all duration-200 no-underline"
          >
            Sign In
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-card border border-border rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute -top-10 -left-10 w-36 h-36 bg-accent/10 rounded-full blur-2xl pointer-events-none" />

            {/* Header */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/10 border border-accent/30 text-3xl mb-3 shadow-[0_0_20px_var(--color-accent-glow)]">
                {step === 1 ? '🏟️' : '📩'}
              </div>
              <h1 className="text-2xl font-display font-extrabold text-white">
                {step === 1 ? 'Register Your Venue' : 'Verify Your Email'}
              </h1>
              <p className="text-xs text-text-muted mt-1">
                {step === 1
                  ? 'Create your Owner Portal account to manage arenas & bookings'
                  : `Enter the 6-digit code sent to ${email}`}
              </p>
            </div>

            {/* Progress bar */}
            <div className="flex items-center gap-2 mb-6">
              <div className={`h-1.5 flex-1 rounded-full transition-colors ${step >= 1 ? 'bg-accent' : 'bg-border'}`} />
              <div className={`h-1.5 flex-1 rounded-full transition-colors ${step >= 2 ? 'bg-accent' : 'bg-border'}`} />
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-start gap-2">
                <span className="shrink-0">⚠️</span>
                <span>
                  {error}
                  {(error.includes('already exists') || error.includes('login instead')) && (
                    <Link href="/login" className="ml-1 underline font-bold text-accent">Go to Login →</Link>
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

            {/* STEP 1 */}
            {step === 1 && (
              <form onSubmit={handleRegister} className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Full Name <span className="text-accent">*</span>
                  </label>
                  <input type="text" placeholder="e.g. Vikram Singh" value={name}
                    onChange={(e) => setName(e.target.value)} required
                    className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-accent">*</span>
                  </label>
                  <input type="email" placeholder="you@yourarena.com" value={email}
                    onChange={(e) => setEmail(e.target.value)} required
                    className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Mobile Number <span className="text-accent">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-xs font-bold text-text-muted">+91</span>
                    <input type="tel" placeholder="10-digit number" maxLength={10}
                      value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} required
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
                    <input type={showPw ? 'text' : 'password'} placeholder="Minimum 8 characters"
                      value={password} onChange={(e) => setPassword(e.target.value)} required
                      className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                    />
                    <button type="button" onClick={() => setShowPw((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white text-sm">
                      {showPw ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="mt-2">
                      <div className="flex gap-1 mb-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div key={n} className="h-1 flex-1 rounded-full transition-all duration-300"
                            style={{ backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)' }} />
                        ))}
                      </div>
                      <p className="text-[11px]" style={{ color: pwStrength.color }}>{pwStrength.label}</p>
                    </div>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Confirm Password <span className="text-accent">*</span>
                  </label>
                  <div className="relative">
                    <input type={showConfirm ? 'text' : 'password'} placeholder="Re-enter password"
                      value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required
                      className={`w-full bg-elevated border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-accent transition-colors placeholder:text-text-muted ${confirmPw && confirmPw !== password ? 'border-red-500' : 'border-border'
                        }`}
                    />
                    <button type="button" onClick={() => setShowConfirm((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white text-sm">
                      {showConfirm ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {confirmPw && confirmPw !== password && (
                    <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
                  )}
                </div>

                <div className="bg-elevated/60 border border-border/60 rounded-xl p-3 text-[11px] text-text-secondary flex items-start gap-2">
                  <span className="text-accent shrink-0">💡</span>
                  <span>After registering, you&apos;ll verify your email then set up your arena details.</span>
                </div>

                <button type="submit" disabled={loading}
                  className="w-full bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                      Creating Account...
                    </span>
                  ) : 'Create Account & Verify Email →'}
                </button>

                <p className="text-center text-xs text-text-muted pt-1">
                  Already have an account?{' '}
                  <Link href="/login" className="text-accent font-bold hover:underline">Sign In</Link>
                </p>
              </form>
            )}

            {/*  STEP 2: OTP  */}
            {step === 2 && (
              <form onSubmit={handleVerify} className="space-y-5 animate-fade-in">
                <div className="flex items-center justify-between bg-elevated border border-border/80 rounded-xl p-3 text-xs">
                  <div className="truncate pr-2">
                    <span className="text-text-muted block text-[10px] uppercase font-bold">Code sent to:</span>
                    <span className="font-semibold text-white">{email}</span>
                  </div>
                  <button type="button"
                    onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); setError(''); }}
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
                  <p className="text-[11px] text-text-muted mt-2 text-center">⏰ Expires in 5 minutes</p>
                </div>

                <button type="submit" disabled={loading || otp.join('').length < 6}
                  className="w-full bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 min-h-12 flex items-center justify-center text-sm cursor-pointer">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                      Verifying...
                    </span>
                  ) : 'Verify & Activate Account ✓'}
                </button>

                <div className="text-center pt-2 border-t border-border/40">
                  {cooldown > 0 ? (
                    <span className="text-xs text-text-muted">Resend in <strong className="text-accent font-mono">{cooldown}s</strong></span>
                  ) : isLocked ? (
                    <span className="text-xs text-red-400 font-semibold">Daily limit reached. Try again tomorrow.</span>
                  ) : (
                    <button type="button" onClick={handleResend} disabled={loading}
                      className="text-xs text-accent font-bold hover:underline cursor-pointer">
                      Didn&apos;t get the code? Resend
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          <p className="text-center text-[11px] text-text-muted mt-4">
            AllArena Owner Portal · Secure access for venue managers
          </p>
        </div>
      </div>
    </div>
  );
}
