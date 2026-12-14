'use client';

import { useState } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon } from '@/components/Icons';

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

  const [nameOverride, setNameOverride] = useState<string | null>(null);
  const name = nameOverride ?? owner?.name ?? '';
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
      <div className="pb-4 border-b border-border">
        <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
          Settings
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          Manage your owner profile details and password.
        </p>
      </div>

      {/* Profile Card */}
      <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-elevated border border-border text-text-primary font-display font-medium text-base flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display font-medium text-text-primary text-base truncate leading-tight">
            {owner.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-text-secondary">
            <span className="truncate">{owner.email}</span>
            <span className="font-mono tabular-nums">+91 {owner.phone}</span>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border shrink-0 ${
            owner.status === 'APPROVED'
              ? 'bg-purple-subtle text-purple border-purple/30'
              : owner.status === 'PENDING'
              ? 'bg-elevated text-warning border-border'
              : 'bg-danger-subtle text-danger border-danger/30'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              owner.status === 'APPROVED'
                ? 'bg-purple'
                : owner.status === 'PENDING'
                ? 'bg-warning'
                : 'bg-danger'
            }`}
            aria-hidden="true"
          />
          {owner.status === 'APPROVED' ? 'Verified' : owner.status}
        </span>
      </div>

      {/* Read-only info */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-3">
        <h4 className="text-xs font-medium text-text-secondary">
          Account information
        </h4>
        <div className="divide-y divide-border text-xs">
          {[
            { label: 'Email address', value: owner.email },
            { label: 'Phone number', value: `+91 ${owner.phone}` },
            { label: 'Account status', value: owner.status },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between py-2.5 gap-4">
              <span className="text-text-secondary">{label}</span>
              <span className="text-text-primary font-medium font-mono">{value}</span>
            </div>
          ))}
        </div>
        {/* <p className="text-[11px] text-text-muted">
          To update your registered email or mobile number, contact support.
        </p> */}
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h3 className="font-display font-medium text-text-primary text-base">Edit profile</h3>

        {msg && (
          <div
            className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
              msg.type === 'ok'
                ? 'bg-purple-subtle border-purple/30 text-purple'
                : 'bg-danger-subtle border-danger/30 text-danger'
            }`}
          >
            {msg.type === 'ok' ? (
              <CheckIcon className="w-4 h-4 shrink-0" />
            ) : (
              <AlertIcon className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1.5">
            Full name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setNameOverride(e.target.value)}
            required
            className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted"
          />
        </div>

        <div className="border-t border-border pt-4 space-y-4">
          <p className="text-xs font-medium text-text-secondary">
            Change password <span className="text-text-muted font-normal">(optional)</span>
          </p>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">
              Current password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="Required if updating password"
                className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                aria-label={showCurrent ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
              >
                {showCurrent ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">
              New password
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 bg-surface border border-border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
              >
                {showNew ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
            {newPw.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className="h-1 flex-1 rounded-full transition-colors duration-150"
                      style={{
                        backgroundColor:
                          n <= pwStrength.score ? pwStrength.color : 'rgba(237,237,237,0.08)',
                      }}
                    />
                  ))}
                </div>
                <p className="text-[11px] font-medium" style={{ color: pwStrength.color }}>
                  Strength: {pwStrength.label}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs text-text-secondary mb-1.5">
              Confirm new password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
                className={`w-full h-11 bg-surface border rounded-lg px-3.5 pr-10 text-sm text-text-primary outline-none focus:border-accent/60 placeholder:text-text-muted ${
                  confirmPw && confirmPw !== newPw ? 'border-danger' : 'border-border'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer bg-transparent border-none p-0"
              >
                {showConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
            {confirmPw && confirmPw !== newPw && (
              <p className="text-[11px] text-danger mt-1">Passwords do not match</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="w-full h-11 bg-accent hover:bg-[#FF6E73] text-[#111312] font-display font-semibold text-sm rounded-lg disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}
