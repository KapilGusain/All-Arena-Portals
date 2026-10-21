'use client';

import { useState } from 'react';

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<'profile' | 'platform'>('profile');

  // Profile
  const [adminName, setAdminName] = useState('Super Admin');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function getStrength(pw: string): { score: number; label: string; color: string } {
    if (!pw) return { score: 0, label: '', color: '' };
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    if (s <= 1) return { score: s, label: 'Weak', color: '#ef4444' };
    if (s <= 2) return { score: s, label: 'Fair', color: '#f59e0b' };
    if (s <= 3) return { score: s, label: 'Good', color: '#3b82f6' };
    return { score: s, label: 'Strong', color: '#10b981' };
  }

  const pwStrength = getStrength(newPw);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (newPw && newPw !== confirmPw) { setProfileMsg({ type: 'err', text: 'Passwords do not match' }); return; }
    if (newPw && newPw.length < 8) { setProfileMsg({ type: 'err', text: 'Password must be at least 8 characters' }); return; }
    setProfileLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    setProfileMsg({ type: 'ok', text: 'Profile display updated. Note: Admin credentials are managed via environment variables.' });
    setCurrentPw(''); setNewPw(''); setConfirmPw('');
    setProfileLoading(false);
  };

  const TABS: [string, string][] = [
    ['profile', '👤 Profile & Security'],
    ['platform', '⚙️ Platform Config'],
  ];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">Manage admin profile, security, and platform configuration.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-900/60 p-1 rounded-xl border border-slate-800 w-full sm:w-fit overflow-x-auto">
        {TABS.map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab as any)}
            className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* ── Profile Tab ────────────────────────────────────────────────── */}
      {activeTab === 'profile' && (
        <div className="space-y-4 sm:space-y-5 animate-fade-in">
          {/* Admin card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/30 text-emerald-400 font-extrabold text-lg sm:text-xl flex items-center justify-center shrink-0">
              AD
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white text-base sm:text-lg truncate">{adminName}</p>
              <p className="text-xs text-slate-400 truncate">✉️ admin@turf.com</p>
              <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Super Admin
              </span>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
            <h3 className="font-bold text-white text-base">Edit Profile</h3>

            {profileMsg && (
              <div className={`p-3 rounded-xl text-xs sm:text-sm border flex items-start gap-2 ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}>
                <span className="mt-0.5 shrink-0">{profileMsg.type === 'ok' ? '✓' : '⚠️'}</span>
                <span>{profileMsg.text}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Display Name</label>
              <input type="text" value={adminName} onChange={(e) => setAdminName(e.target.value)} required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div className="border-t border-slate-800 pt-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Change Password <span className="text-slate-600 normal-case">(optional)</span>
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Current Password</label>
                  <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} placeholder="Current admin password"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">New Password</label>
                  <div className="relative">
                    <input type={showNew ? 'text' : 'password'} value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="Min 8 characters"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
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
                          <div key={n} className="h-1 flex-1 rounded-full transition-all"
                            style={{ backgroundColor: n <= pwStrength.score ? pwStrength.color : 'rgba(255,255,255,0.08)' }} />
                        ))}
                      </div>
                      <p className="text-[11px]" style={{ color: pwStrength.color }}>{pwStrength.label}</p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Confirm New Password</label>
                  <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Re-enter new password"
                    className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 sm:py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600 ${
                      confirmPw && confirmPw !== newPw ? 'border-red-500' : 'border-slate-700'
                    }`}
                  />
                  {confirmPw && confirmPw !== newPw && (
                    <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
                  )}
                </div>
              </div>
            </div>

            <button type="submit" disabled={profileLoading}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm rounded-xl transition-all disabled:opacity-50 cursor-pointer">
              {profileLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          {/* Env note */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 leading-relaxed">
              ⚙️ <strong className="text-slate-300">Admin credentials</strong> are managed via environment variables in <code className="text-emerald-400 bg-slate-800 px-1 rounded">apps/admin/.env</code>.
              Update <code className="text-emerald-400 bg-slate-800 px-1 rounded">ADMIN_EMAIL</code> and <code className="text-emerald-400 bg-slate-800 px-1 rounded">ADMIN_PASSWORD</code> to change login credentials.
            </p>
          </div>
        </div>
      )}

      {/* ── Platform Tab ───────────────────────────────────────────────── */}
      {activeTab === 'platform' && (
        <div className="space-y-4 sm:space-y-5 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
            <h3 className="font-bold text-white text-base">Environment Configuration</h3>
            <div className="space-y-3 text-sm">
              {[
                { key: 'DATABASE_URL', desc: 'Aiven MySQL connection string with pool settings', file: '.env (root)' },
                { key: 'GMAIL_USER', desc: 'Gmail address used to send booking confirmation emails', file: 'apps/web/.env' },
                { key: 'GMAIL_APP_PASSWORD', desc: 'Gmail App Password (not your Gmail password)', file: 'apps/web/.env' },
                { key: 'JWT_SECRET', desc: 'Secret key for signing user auth tokens', file: 'apps/web/.env' },
                { key: 'ADMIN_EMAIL', desc: 'Admin panel login email', file: 'apps/admin/.env' },
                { key: 'ADMIN_PASSWORD', desc: 'Admin panel login password', file: 'apps/admin/.env' },
              ].map(({ key, desc, file }) => (
                <div key={key} className="p-3.5 sm:p-4 bg-slate-950 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-3">
                  <code className="text-emerald-400 text-xs font-mono shrink-0 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10 self-start">
                    {key}
                  </code>
                  <div className="min-w-0">
                    <p className="text-slate-200 text-xs">{desc}</p>
                    <p className="text-slate-500 text-[10px] mt-0.5 font-mono">{file}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
            <h3 className="font-bold text-white text-base">Email System</h3>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl gap-2">
                <span className="truncate">Booking confirmation email (to user)</span>
                <span className="text-emerald-400 font-semibold shrink-0">● Enabled</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl gap-2">
                <span className="truncate">Booking notification email (to owner)</span>
                <span className="text-emerald-400 font-semibold shrink-0">● Enabled</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl gap-2">
                <span className="truncate">OTP verification email</span>
                <span className="text-emerald-400 font-semibold shrink-0">● Enabled</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl gap-2">
                <span className="truncate">OTP rate limit (per user/day)</span>
                <span className="text-blue-400 font-semibold shrink-0">3 attempts</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl gap-2">
                <span className="truncate">OTP expiry window</span>
                <span className="text-blue-400 font-semibold shrink-0">5 minutes</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
