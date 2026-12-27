'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAdminAuth } from '@/lib/auth-context';

interface SystemStatusData {
  database: { status: 'online' | 'offline'; latencyMs: number; details: string; ok: boolean };
  pool: { status: 'online' | 'warning' | 'offline'; active: number; limit: number; details: string; ok: boolean };
  email: { status: 'verified' | 'unconfigured' | 'error'; user?: string; details: string; ok: boolean };
  realtime: { status: 'online' | 'idle'; port: number; details: string; ok: boolean };
  timestamp: string;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  } catch {
    return '—';
  }
}

export default function AdminSettingsPage() {
  const { admin, updateProfile } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'platform'>('profile');

  // Profile Form State
  const [adminName, setAdminName] = useState(admin?.name || 'Super Admin');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Live telemetry for Platform tab
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(null);
  const [testingStatus, setTestingStatus] = useState(false);

  // Razorpay Gateway Configuration
  const [rzpKeyId, setRzpKeyId] = useState('');
  const [rzpKeySecret, setRzpKeySecret] = useState('');
  const [rzpWebhookSecret, setRzpWebhookSecret] = useState('');
  const [rzpWebhookUrl, setRzpWebhookUrl] = useState('');
  const [rzpMeta, setRzpMeta] = useState<{
    source?: string;
    keySecretMasked?: string;
    webhookSecretMasked?: string;
  } | null>(null);
  const [rzpSaving, setRzpSaving] = useState(false);
  const [rzpTesting, setRzpTesting] = useState(false);
  const [rzpMsg, setRzpMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchRazorpayConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/razorpay');
      if (res.ok) {
        const data = await res.json();
        if (data.config) {
          setRzpKeyId(data.config.keyId || '');
          setRzpWebhookUrl(data.config.webhookUrl || '');
          setRzpMeta({
            source: data.config.source,
            keySecretMasked: data.config.keySecretMasked,
            webhookSecretMasked: data.config.webhookSecretMasked,
          });
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSaveRazorpay = async (e: React.FormEvent) => {
    e.preventDefault();
    setRzpMsg(null);
    setRzpSaving(true);
    try {
      const res = await fetch('/api/admin/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          keyId: rzpKeyId,
          keySecret: rzpKeySecret || undefined,
          webhookSecret: rzpWebhookSecret || undefined,
          webhookUrl: rzpWebhookUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRzpMsg({ type: 'err', text: data.error || 'Failed to save Razorpay credentials' });
      } else {
        setRzpMsg({ type: 'ok', text: data.message });
        setRzpKeySecret('');
        setRzpWebhookSecret('');
        fetchRazorpayConfig();
      }
    } catch {
      setRzpMsg({ type: 'err', text: 'Network error saving Razorpay config' });
    } finally {
      setRzpSaving(false);
    }
  };

  const handleTestRazorpay = async () => {
    setRzpMsg(null);
    setRzpTesting(true);
    try {
      const res = await fetch('/api/admin/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          keyId: rzpKeyId || undefined,
          keySecret: rzpKeySecret || undefined,
        }),
      });
      const data = await res.json();
      setRzpMsg({
        type: res.ok ? 'ok' : 'err',
        text: res.ok ? data.message : data.error || 'Connection test failed',
      });
    } catch {
      setRzpMsg({ type: 'err', text: 'Network error testing Razorpay connection' });
    } finally {
      setRzpTesting(false);
    }
  };

  // Sync admin name when admin data loads
  useEffect(() => {
    if (admin?.name) {
      setAdminName(admin.name);
    }
  }, [admin]);

  const fetchLiveStatus = useCallback(async () => {
    setTestingStatus(true);
    try {
      const res = await fetch('/api/admin/system-status');
      if (res.ok) {
        const data = await res.json();
        setSystemStatus(data);
      }
    } catch (err) {
      console.error('Error testing live status:', err);
    } finally {
      setTestingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'platform') {
      fetchLiveStatus();
      fetchRazorpayConfig();
    }
  }, [activeTab, fetchLiveStatus, fetchRazorpayConfig]);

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

    if (newPw) {
      if (newPw !== confirmPw) {
        setProfileMsg({ type: 'err', text: 'New passwords do not match' });
        return;
      }
      if (newPw.length < 8) {
        setProfileMsg({ type: 'err', text: 'Password must be at least 8 characters' });
        return;
      }
      if (!currentPw) {
        setProfileMsg({ type: 'err', text: 'Please enter your current password to verify identity' });
        return;
      }
    }

    try {
      setProfileLoading(true);
      await updateProfile({
        name: adminName,
        currentPassword: currentPw || undefined,
        newPassword: newPw || undefined,
      });

      setProfileMsg({ type: 'ok', text: 'Profile & credentials updated successfully in database.' });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: any) {
      setProfileMsg({ type: 'err', text: err.message || 'Failed to update profile.' });
    } finally {
      setProfileLoading(false);
    }
  };

  const displayName = admin?.name || 'Administrator';
  const displayEmail = admin?.email || 'admin@turf.com';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  const TABS: [string, string][] = [
    ['profile', '👤 Profile & Security'],
    ['platform', '⚙️ Platform Config'],
  ];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-4xl mx-auto">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Settings</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Database-driven administrator profile, security, and live platform diagnostics.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-900/60 p-1 rounded-xl border border-slate-800 w-full sm:w-fit overflow-x-auto">
          {TABS.map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab ? 'bg-emerald-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="space-y-4 sm:space-y-5 animate-fade-in">
          {/* Real Admin Profile Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 shadow-lg">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/30 text-emerald-400 font-extrabold text-lg sm:text-xl flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-white text-base sm:text-lg truncate">{displayName}</p>
                <p className="text-xs text-slate-400 truncate">✉️ {displayEmail}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Role: {admin?.role || 'ADMIN'}
                  </span>
                  {admin?.phone && (
                    <span className="text-[11px] text-slate-500 font-mono">📞 +91 {admin.phone}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="hidden sm:block text-right shrink-0">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Admin Since</span>
              <span className="text-xs text-slate-300 font-semibold">{formatDate(admin?.createdAt)}</span>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 shadow-lg">
            <h3 className="font-bold text-white text-base">Edit Administrator Profile</h3>

            {profileMsg && (
              <div className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-start gap-2.5 ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}>
                <span className="mt-0.5 shrink-0 text-sm">{profileMsg.type === 'ok' ? '✓' : '⚠️'}</span>
                <span>{profileMsg.text}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Email Address <span className="text-slate-500 normal-case">(primary identifier)</span>
              </label>
              <input
                type="email"
                value={displayEmail}
                disabled
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-2.5 sm:py-3 text-sm text-slate-400 cursor-not-allowed"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                To update your login email address, please modify <code className="text-emerald-400">ADMIN_EMAIL</code> in <code className="text-slate-400">apps/admin/.env</code>.
              </p>
            </div>

            <div className="border-t border-slate-800 pt-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Change Password <span className="text-slate-600 normal-case">(optional)</span>
              </p>
              <div className="space-y-4">
                {/* Current password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      placeholder="Enter current admin password"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                    >
                      {showCurrent ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>

                {/* New password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 sm:py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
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
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 sm:py-3 pr-11 text-sm text-white outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600 ${
                        confirmPw && confirmPw !== newPw ? 'border-red-500' : 'border-slate-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((p) => !p)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                    >
                      {showConfirm ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {confirmPw && confirmPw !== newPw && (
                    <p className="text-[11px] text-red-400 mt-1">Passwords do not match</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={profileLoading}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm rounded-xl transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              {profileLoading ? 'Saving to Database...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>
      )}

      {/* Platform Tab */}
      {activeTab === 'platform' && (
        <div className="space-y-4 sm:space-y-5 animate-fade-in">
          {/* Live System Diagnostics */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">Live Infrastructure Telemetry</h3>
                <p className="text-[11px] text-slate-400">Real-time health check on active servers and external APIs</p>
              </div>
              <button
                onClick={fetchLiveStatus}
                disabled={testingStatus}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <span className={testingStatus ? 'animate-spin' : ''}>↻</span>
                <span>{testingStatus ? 'Verifying...' : 'Test Connection'}</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">TiDB Cloud Database</p>
                  <p className="text-[10px] text-slate-500">{systemStatus?.database.details || 'Connecting...'}</p>
                </div>
                <span className={`font-semibold shrink-0 ${systemStatus?.database.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                  {systemStatus?.database.ok ? `● ${systemStatus.database.latencyMs}ms Online` : '✕ Offline'}
                </span>
              </div>

              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">Prisma Connection Pooling</p>
                  <p className="text-[10px] text-slate-500">{systemStatus?.pool.details || 'Checking connection limit...'}</p>
                </div>
                <span className={`font-semibold shrink-0 ${systemStatus?.pool.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {systemStatus?.pool.ok ? `● ${systemStatus.pool.active} Active Threads` : '⚠ Inactive'}
                </span>
              </div>

              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">Nodemailer (Gmail SMTP)</p>
                  <p className="text-[10px] text-slate-500">{systemStatus?.email.details || 'Checking handshake...'}</p>
                </div>
                <span className={`font-semibold shrink-0 ${systemStatus?.email.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {systemStatus?.email.ok ? '● Handshake Verified' : '⚠ Action Required'}
                </span>
              </div>

              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">Socket.IO Realtime Engine</p>
                  <p className="text-[10px] text-slate-500">{systemStatus?.realtime.details || 'Checking port 5000...'}</p>
                </div>
                <span className={`font-semibold shrink-0 ${systemStatus?.realtime.ok ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {systemStatus?.realtime.ok ? '● Active (Port 5000)' : '○ Standby'}
                </span>
              </div>
            </div>
          </div>

          {/* Razorpay Gateway & Route Configuration */}
          <form onSubmit={handleSaveRazorpay} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base">Razorpay Gateway &amp; Route Connection</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure Admin Merchant API Keys &amp; Webhook Secret for ₹100 advance capture, 3h refunds, and 80/20 owner payouts.
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-emerald-400">
                Source: {rzpMeta?.source || 'checking…'}
              </span>
            </div>

            {rzpMsg && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  rzpMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/20 text-red-400'
                }`}
              >
                {rzpMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Razorpay Key ID</label>
                <input
                  type="text"
                  value={rzpKeyId}
                  onChange={(e) => setRzpKeyId(e.target.value)}
                  placeholder="rzp_live_... or rzp_test_..."
                  className="w-full h-10 bg-slate-950 border border-slate-800 rounded-xl px-3 text-xs text-white font-mono outline-none focus:border-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Razorpay Key Secret {rzpMeta?.keySecretMasked ? `(${rzpMeta.keySecretMasked})` : ''}
                </label>
                <input
                  type="password"
                  value={rzpKeySecret}
                  onChange={(e) => setRzpKeySecret(e.target.value)}
                  placeholder="Enter Key Secret to update"
                  className="w-full h-10 bg-slate-950 border border-slate-800 rounded-xl px-3 text-xs text-white font-mono outline-none focus:border-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Webhook Secret {rzpMeta?.webhookSecretMasked ? `(${rzpMeta.webhookSecretMasked})` : ''}
                </label>
                <input
                  type="password"
                  value={rzpWebhookSecret}
                  onChange={(e) => setRzpWebhookSecret(e.target.value)}
                  placeholder="Enter Webhook Secret to update"
                  className="w-full h-10 bg-slate-950 border border-slate-800 rounded-xl px-3 text-xs text-white font-mono outline-none focus:border-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Webhook Endpoint URL</label>
                <input
                  type="url"
                  value={rzpWebhookUrl}
                  onChange={(e) => setRzpWebhookUrl(e.target.value)}
                  placeholder="https://your-web-domain.com/api/payments/webhook"
                  className="w-full h-10 bg-slate-950 border border-slate-800 rounded-xl px-3 text-xs text-white font-mono outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={rzpSaving}
                className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {rzpSaving ? 'Saving…' : 'Save Razorpay Config'}
              </button>
              <button
                type="button"
                onClick={handleTestRazorpay}
                disabled={rzpTesting}
                className="h-9 px-4 rounded-xl bg-slate-950 border border-slate-700 hover:border-slate-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {rzpTesting ? 'Testing…' : 'Test Connection'}
              </button>
            </div>
          </form>

          {/* Environment Variables Reference */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-lg">
            <h3 className="font-bold text-white text-base">Environment Configuration Reference</h3>
            <div className="space-y-3 text-sm">
              {[
                { key: 'DB_URL / DATABASE_URL', desc: 'TiDB Cloud Serverless connection pool with sslaccept=strict & connection_limit', file: '.env (root)' },
                { key: 'GMAIL_USER', desc: 'Sender Gmail for booking alerts & OTP authentication', file: 'apps/admin/.env' },
                { key: 'GMAIL_APP_PASSWORD', desc: '16-character Google App Password (2FA enabled)', file: 'apps/admin/.env' },
                { key: 'JWT_SECRET', desc: 'Cryptographic secret for signing admin httpOnly session tokens', file: 'apps/admin/.env' },
                { key: 'ADMIN_EMAIL', desc: 'Default administrative account login email', file: 'apps/admin/.env' },
                { key: 'ADMIN_PASSWORD', desc: 'Initial password seeded into database on first startup', file: 'apps/admin/.env' },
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
        </div>
      )}
    </div>
  );
}
