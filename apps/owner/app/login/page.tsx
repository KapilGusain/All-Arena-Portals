'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

type Tab = 'login' | 'register';

export default function OwnerLoginPage() {
  const router = useRouter();
  const { login, register } = useOwnerAuth();
  const [tab, setTab] = useState<Tab>('login');

  // Login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginEmail, setLoginEmail] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!loginPhone.trim() && !loginEmail.trim()) {
      setError('Please enter your phone number or email');
      return;
    }
    try {
      setLoading(true);
      await login(loginPhone.trim(), loginEmail.trim() || undefined);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!regName.trim()) { setError('Full name is required'); return; }
    if (!regPhone.trim()) { setError('Phone number is required'); return; }
    if (!regEmail.trim()) { setError('Email address is required'); return; }
    if (!/^\d{10}$/.test(regPhone.trim())) { setError('Phone must be exactly 10 digits'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) { setError('Invalid email address'); return; }
    try {
      setLoading(true);
      await register(regName.trim(), regPhone.trim(), regEmail.trim());
      // After register → go to turf setup
      router.push('/setup-turf');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-base p-4">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-2xl">
          {/* Logo */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/10 border border-accent/30 text-3xl mb-3">
              🏟️
            </div>
            <h1 className="text-2xl font-display font-extrabold text-white">
              TURF Owner Portal
            </h1>
            <p className="text-xs text-text-muted mt-1">
              Manage your grounds, bookings & earnings
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="flex bg-surface border border-border rounded-xl p-1 mb-6">
            <button
              id="tab-login"
              onClick={() => switchTab('login')}
              className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all duration-200 ${
                tab === 'login'
                  ? 'bg-accent text-black shadow-[0_2px_10px_rgba(0,230,118,0.3)]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Login
            </button>
            <button
              id="tab-register"
              onClick={() => switchTab('register')}
              className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all duration-200 ${
                tab === 'register'
                  ? 'bg-accent text-black shadow-[0_2px_10px_rgba(0,230,118,0.3)]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Register
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs text-center">
              {error}
            </div>
          )}

          {/* ── LOGIN FORM ── */}
          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4 animate-fade-in">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                  Phone Number
                </label>
                <input
                  id="login-phone"
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                  Email Address <span className="text-text-muted font-normal">(or phone above)</span>
                </label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="e.g. you@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              <button
                id="btn-login"
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(0,230,118,0.25)] disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Enter Dashboard →'}
              </button>

              <p className="text-center text-xs text-text-muted pt-1">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className="text-accent font-semibold hover:underline"
                >
                  Register here
                </button>
              </p>
            </form>
          )}

          {/* ── REGISTER FORM ── */}
          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4 animate-fade-in">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                  Full Name <span className="text-danger">*</span>
                </label>
                <input
                  id="reg-name"
                  type="text"
                  placeholder="e.g. Vikram Singh"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                  Phone Number <span className="text-danger">*</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                  Email Address <span className="text-danger">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  placeholder="e.g. vikram@yourarena.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                  required
                />
              </div>

              <div className="bg-elevated border border-border rounded-lg px-3 py-2.5 text-xs text-text-secondary">
                💡 After registering, you&apos;ll set up your turf details in the next step.
              </div>

              <button
                id="btn-register"
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-accent hover:bg-[#1aff88] text-black font-display font-bold py-3 px-4 rounded-xl transition-all duration-200 shadow-[0_4px_20px_rgba(0,230,118,0.25)] disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Creating account...' : 'Create Account →'}
              </button>

              <p className="text-center text-xs text-text-muted pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className="text-accent font-semibold hover:underline"
                >
                  Login here
                </button>
              </p>
            </form>
          )}
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] text-text-muted mt-4">
          TURF Owner Portal · Secure access for venue managers
        </p>
      </div>
    </div>
  );
}
