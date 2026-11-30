'use client';

import { useState, useEffect } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';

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

export default function OwnerSettingsPage() {
  const { owner, refreshSession } = useOwnerAuth();

  const [name, setName] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (owner?.name) setName(owner.name);
  }, [owner]);

  const pwStrength = getPasswordStrength(newPw);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (newPw && newPw !== confirmPw) {
      setMsg({ type: 'err', text: 'New passwords do not match' });
      return;
    }
    if (newPw && newPw.length < 8) {
      setMsg({ type: 'err', text: 'Password must be at least 8 characters' });
      return;
    }
    if (newPw && !currentPw) {
      setMsg({ type: 'err', text: 'Current password is required to change password' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          currentPassword: currentPw || undefined,
          newPassword: newPw || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Update failed' });
      } else {
        setMsg({ type: 'ok', text: 'Profile updated successfully!' });
        setCurrentPw('');
        setNewPw('');
        setConfirmPw('');
        if (data.owner?.name) refreshSession({ name: data.owner.name });
      }
    } catch {
      setMsg({ type: 'err', text: 'Network error. Try again.' });
    } finally {
      setLoading(false);
    }
  };

  if (!owner) return null;

  const initials = owner.name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'OW';

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="animate-fade-in-up">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary tracking-tight">
          ⚙️ Settings
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Manage your owner profile details, security, and account preferences.
        </p>
      </div>

      {/* Profile Card */}
      <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4 relative overflow-hidden shadow-lg animate-fade-in-up">
        <div className="absolute -top-6 -right-6 w-24 h-24 bg-accent/10 rounded-full blur-xl pointer-events-none" />
        <div className="w-14 h-14 rounded-2xl bg-accent/20 border-2 border-accent/40 text-accent font-display font-black text-xl flex items-center justify-center shrink-0 shadow-[0_0_16px_var(--color-accent-glow,rgba(255,90,95,0.2))]">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-display font-extrabold text-text-primary text-lg truncate leading-tight">
            {owner.name}
          </p>
          <div className="flex flex-col gap-0.5 mt-1">
            <span className="text-xs text-text-secondary truncate">✉️ {owner.email}</span>
            <span className="text-xs text-text-secondary font-mono">📞 +91 {owner.phone}</span>
          </div>
        </div>
        <span
          className={`ml-auto text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${owner.status === 'APPROVED'
              ? 'bg-accent/10 text-accent border-accent/30'
              : owner.status === 'PENDING'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'bg-red-500/10 text-red-400 border-red-500/30'
            }`}
        >
          {owner.status === 'APPROVED' ? '✓ Verified' : owner.status}
        </span>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-card border border-border rounded-2xl p-5 md:p-6 space-y-5 shadow-lg">
        <h3 className="font-display font-bold text-text-primary text-base">Edit Profile</h3>

        {msg && (
          <div
            className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-center gap-2.5 ${msg.type === 'ok'
                ? 'bg-accent/10 border-accent/30 text-accent'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}
          >
            <span className="shrink-0">{msg.type === 'ok' ? '✓' : '⚠️'}</span>
            <span>{msg.text}</span>
          </div>
        )}

        {/* Name */}
        <div>
          <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
            Full Name <span className="text-accent">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-muted"
          />
        </div>

        {/* Password Section */}
        <div className="border-t border-border/60 pt-5">
          <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-4">
            Change Password <span className="text-text-muted normal-case font-normal">(optional)</span>
          </p>

          {/* Current password */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="Required if updating password"
                className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
              >
                {showCurrent ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* New password */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Min 8 characters"
                className="w-full bg-elevated border border-border rounded-xl px-4 py-3 pr-11 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
              >
                {showNew ? '🙈' : '👁️'}
              </button>
            </div>
            {newPw.length > 0 && (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className="h-1 flex-1 rounded-full transition-all duration-300"
                      style={{
                        backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)',
                      }}
                    />
                  ))}
                </div>
                <p className="text-[11px] font-semibold" style={{ color: pwStrength.color }}>
                  Strength: {pwStrength.label}
                </p>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div>
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
                className={`w-full bg-elevated border rounded-xl px-4 py-3 pr-11 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-muted ${confirmPw && confirmPw !== newPw ? 'border-red-500' : 'border-border'
                  }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
              >
                {showConfirm ? '🙈' : '👁️'}
              </button>
            </div>
            {confirmPw && confirmPw !== newPw && (
              <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="w-full py-3 bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold text-sm rounded-xl transition-all shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>

      {/* Read-only info */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-md">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">
          Account Info (Read-only)
        </h4>
        <div className="space-y-2.5 text-sm">
          {[
            { label: 'Email Address', value: owner.email, icon: '✉️' },
            { label: 'Phone Number', value: `+91 ${owner.phone}`, icon: '📞' },
            { label: 'Account Status', value: owner.status, icon: '🛡️' },
          ].map(({ label, value, icon }) => (
            <div
              key={label}
              className="flex items-center justify-between py-2 border-b border-border/40 last:border-0"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{icon}</span>
                <span className="text-text-muted text-xs">{label}</span>
              </div>
              <span className="text-text-primary font-medium text-xs sm:text-sm">{value}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-text-muted mt-3">
          To update registered email or mobile number, please contact administrative support.
        </p>
      </div>
    </div>
  );
}
