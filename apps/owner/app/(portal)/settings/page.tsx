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
  return { score: s, label: 'Strong', color: '#00e676' };
}

export default function OwnerSettingsPage() {
  const { owner, refreshSession } = useOwnerAuth();

  const [name, setName] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => { if (owner?.name) setName(owner.name); }, [owner]);

  const pwStrength = getPasswordStrength(newPw);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (newPw && newPw !== confirmPw) { setMsg({ type: 'err', text: 'New passwords do not match' }); return; }
    if (newPw && newPw.length < 8) { setMsg({ type: 'err', text: 'Password must be at least 8 characters' }); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          currentPassword: currentPw || undefined,
          newPassword: newPw || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setMsg({ type: 'err', text: data.error || 'Update failed' }); }
      else {
        setMsg({ type: 'ok', text: 'Profile updated successfully!' });
        setCurrentPw(''); setNewPw(''); setConfirmPw('');
        if (data.owner?.name) refreshSession({ name: data.owner.name });
      }
    } catch { setMsg({ type: 'err', text: 'Network error. Try again.' }); }
    finally { setLoading(false); }
  };

  if (!owner) return null;

  const initials = owner.name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-slate-400 text-sm mt-1">Manage your profile details and account password.</p>
      </div>

      {/* Profile Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/30 text-emerald-400 font-extrabold text-xl flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-white text-lg truncate">{owner.name}</p>
          <p className="text-xs text-slate-400 truncate">✉️ {owner.email}</p>
          <p className="text-xs text-slate-400 font-mono">📞 {owner.phone}</p>
        </div>
        <span className={`ml-auto text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${
          owner.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
        }`}>{owner.status}</span>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
        <h3 className="font-bold text-white text-base">Edit Profile</h3>

        {msg && (
          <div className={`p-3 rounded-xl text-sm border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}>
            <span>{msg.type === 'ok' ? '✓' : '⚠️'}</span>{msg.text}
          </div>
        )}

        {/* Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Full Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        <div className="border-t border-slate-800 pt-5">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Change Password <span className="text-slate-600 normal-case">(optional)</span></p>

          {/* Current password */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Current Password</label>
            <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="Required if changing password"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
            />
          </div>

          {/* New password */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">New Password</label>
            <div className="relative">
              <input type={showNew ? 'text' : 'password'} value={newPw} onChange={(e) => setNewPw(e.target.value)}
                placeholder="Min 8 characters"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
              />
              <button type="button" onClick={() => setShowNew((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer">
                {showNew ? '🙈' : '👁️'}
              </button>
            </div>
            {newPw.length > 0 && (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1,2,3,4,5].map((n) => (
                    <div key={n} className="h-1 flex-1 rounded-full transition-all duration-300"
                      style={{ backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)' }} />
                  ))}
                </div>
                <p className="text-[11px]" style={{ color: pwStrength.color }}>{pwStrength.label}</p>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Confirm New Password</label>
            <div className="relative">
              <input type={showConfirm ? 'text' : 'password'} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
                className={`w-full bg-slate-950 border rounded-xl px-4 py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600 ${
                  confirmPw && confirmPw !== newPw ? 'border-red-500' : 'border-slate-700'
                }`}
              />
              <button type="button" onClick={() => setShowConfirm((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer">
                {showConfirm ? '🙈' : '👁️'}
              </button>
            </div>
            {confirmPw && confirmPw !== newPw && (
              <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
            )}
          </div>
        </div>

        <button type="submit" disabled={loading || !name.trim()}
          className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm rounded-xl transition-all disabled:opacity-50 cursor-pointer">
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Read-only info */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Account Info (Read-only)</h4>
        <div className="space-y-2 text-sm">
          {[
            { label: 'Email', value: owner.email },
            { label: 'Phone', value: owner.phone },
            { label: 'Account Status', value: owner.status },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0">
              <span className="text-slate-400 text-xs">{label}</span>
              <span className="text-white font-medium">{value}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-600 mt-3">To change email or phone, contact support.</p>
      </div>
    </div>
  );
}
