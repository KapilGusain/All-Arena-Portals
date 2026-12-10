'use client';

import { useCallback, useEffect, useState } from 'react';
import { useOwnerAuth } from '@/lib/auth-context';
import Link from 'next/link';

const SURFACE_OPTIONS = ['Natural Grass', 'Artificial Turf', 'Synthetic'];
const SIZE_OPTIONS = ['5-a-side', '6-a-side', '7-a-side', '8-a-side', '11-a-side', 'Full Size'];
const SPORT_OPTIONS = ['Football', 'Cricket', 'Hockey', 'Volleyball', 'Badminton', 'Futsal', 'Rugby', 'Kabaddi'];
const AMENITY_OPTIONS = [
  { icon: '💡', label: 'Floodlights' },
  { icon: '🚿', label: 'Changing Rooms' },
  { icon: '🚗', label: 'Free Parking' },
  { icon: '💧', label: 'Drinking Water' },
  { icon: '🏪', label: 'Canteen' },
  { icon: '📹', label: 'CCTV' },
  { icon: '🧴', label: 'First Aid' },
  { icon: '📶', label: 'Wi-Fi' },
  { icon: '👟', label: 'Equipment Rental' },
  { icon: '🧊', label: 'Ice Bath' },
];

interface TurfData {
  id: string;
  name: string;
  tagline: string | null;
  location: string;
  city: string;
  address: string | null;
  mapUrl: string | null;
  description: string | null;
  surface: string;
  size: string;
  dimensions: string | null;
  capacity: string | null;
  pricePerHour: number;
  courtCount: number;
  openHour: number;
  closeHour: number;
  nightChargeNotice: string | null;
  sports: string[];
  amenities: { icon: string; label: string }[];
  images: string[];
  isActive: boolean;
  approvalStatus?: string;
  rating: number;
  reviewCount: number;
  badge: string | null;
  createdAt: string;
}

export default function MyTurfPage() {
  const { owner, resolvedTurfId, setActiveTurfId, refreshAuth } = useOwnerAuth();
  const ownerId = owner?.id;
  const [allTurfs, setAllTurfs] = useState<TurfData[]>([]);
  const [turf, setTurf] = useState<TurfData | null>(null);
  const [editTurf, setEditTurf] = useState<TurfData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'details' | 'photos' | 'amenities'>('details');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [customSportInput, setCustomSportInput] = useState('');
  const [customFacilityInput, setCustomFacilityInput] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadWarning, setUploadWarning] = useState('');

  const fetchTurf = useCallback(async (signal?: AbortSignal) => {
    if (!ownerId) return;
    setLoading(true);
    setEditMode(false);
    setError('');
    try {
      const res = await fetch('/api/turf?all=true', { signal });
      const data = await res.json();
      if (signal?.aborted) return;
      const list: TurfData[] = Array.isArray(data.turfs) ? data.turfs : [];
      setAllTurfs(list);
      const selected =
        (resolvedTurfId ? list.find((t) => t.id === resolvedTurfId) : undefined) ??
        list[0] ??
        null;
      setTurf(selected);
      setEditTurf(selected);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error(err);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [ownerId, resolvedTurfId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchTurf(controller.signal);
    return () => controller.abort();
  }, [fetchTurf]);

  if (!owner) return null;

  const handleSave = async () => {
    if (!editTurf) return;
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/turf', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editTurf.id,
          ownerId: owner.id,
          name: editTurf.name,
          tagline: editTurf.tagline,
          location: editTurf.location,
          city: editTurf.city,
          address: editTurf.address,
          mapUrl: editTurf.mapUrl,
          description: editTurf.description,
          surface: editTurf.surface,
          size: editTurf.size,
          dimensions: editTurf.dimensions,
          capacity: editTurf.capacity,
          pricePerHour: Number(editTurf.pricePerHour),
          courtCount: Number(editTurf.courtCount) || 1,
          openHour: Number(editTurf.openHour),
          closeHour: Number(editTurf.closeHour),
          nightChargeNotice: editTurf.nightChargeNotice,
          isActive: editTurf.isActive,
          sports: editTurf.sports,
          amenities: editTurf.amenities,
          images: editTurf.images,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setTurf(data.turf);
      setEditTurf(data.turf);
      setAllTurfs((prev) => prev.map((t) => (t.id === data.turf.id ? data.turf : t)));
      await refreshAuth();
      setEditMode(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditTurf(turf);
    setEditMode(false);
    setError('');
  };

  const set = <K extends keyof TurfData>(key: K, value: TurfData[K]) =>
    setEditTurf((p) => p ? { ...p, [key]: value } : p);

  const toggleSport = (sport: string) => {
    if (!editTurf) return;
    set('sports', editTurf.sports.includes(sport)
      ? editTurf.sports.filter((s) => s !== sport)
      : [...editTurf.sports, sport]);
  };

  const toggleAmenity = (label: string, icon: string) => {
    if (!editTurf) return;
    const exists = editTurf.amenities.find((a) => a.label === label);
    set('amenities', exists
      ? editTurf.amenities.filter((a) => a.label !== label)
      : [...editTurf.amenities, { icon, label }]);
  };

  const isVideoUrl = (url: string) => {
    return /\.(mp4|webm|mov|mkv|avi|m4v)/i.test(url) || url.includes('/video/upload/');
  };

  const addImage = () => {
    if (!editTurf || !imageUrlInput.trim()) return;
    if (editTurf.images.length >= 8) {
      setUploadWarning('⚠️ Maximum 8 media items allowed per turf.');
      return;
    }
    set('images', [...editTurf.images, imageUrlInput.trim()].slice(0, 8));
    setImageUrlInput('');
    setUploadWarning('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files ?? []);
    if (rawFiles.length === 0 || !editTurf) return;
    setUploadWarning('');

    const currentCount = editTurf.images.length;
    if (currentCount >= 8) {
      setUploadWarning('⚠️ Maximum 8 items allowed per arena. Please remove an existing item first.');
      e.target.value = '';
      return;
    }

    const availableSlots = 8 - currentCount;
    let files = rawFiles;
    if (rawFiles.length > availableSlots) {
      files = rawFiles.slice(0, availableSlots);
      setUploadWarning(`⚠️ Only ${availableSlots} item(s) could be selected (maximum 8 allowed).`);
    }

    const validFiles: File[] = [];
    for (const f of files) {
      const isVideo = f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(f.name);
      if (isVideo && f.size > 10 * 1024 * 1024) {
        setUploadWarning(`⚠️ Video "${f.name}" exceeds 10 MB limit (${(f.size / (1024 * 1024)).toFixed(1)} MB). Videos must be under 10 MB.`);
        continue;
      }
      if (!isVideo && f.size > 10 * 1024 * 1024) {
        setUploadWarning(`⚠️ File "${f.name}" exceeds 10 MB limit.`);
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length === 0) {
      e.target.value = '';
      return;
    }

    setUploadingImages(true);
    try {
      const formData = new FormData();
      validFiles.forEach((file) => formData.append('files', file));

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (res.ok && data.urls && data.urls.length > 0) {
        set('images', [...editTurf.images, ...data.urls].slice(0, 8));
      } else {
        setUploadWarning(
          data.error || 'Failed to upload media to Cloudinary. Please check .env credentials.'
        );
      }
    } catch (err) {
      console.error('Image upload failed:', err);
      setUploadWarning('Network error while uploading media to Cloudinary.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const removeImage = (index: number) => {
    if (!editTurf) return;
    set('images', editTurf.images.filter((_, i) => i !== index));
  };

  // Skeleton
  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-10 w-48 rounded-xl" />
        <div className="skeleton h-12 w-full rounded-xl" />
        <div className="skeleton h-48 w-full rounded-xl" />
        <div className="skeleton h-32 w-full rounded-xl" />
      </div>
    );
  }

  // No Turf
  if (!turf) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center space-y-3">
        <h1 className="font-display text-2xl font-medium text-text-primary">No turf yet</h1>
        <p className="text-text-secondary text-sm max-w-sm">
          Set up your arena details to publish your ground on AllArena.
        </p>
        <Link
          href="/setup-turf"
          className="inline-flex items-center gap-2 h-10 px-4 bg-accent text-[#111312] font-display font-semibold text-xs rounded-lg hover:bg-[#FF6E73] no-underline"
        >
          Set up arena
        </Link>
      </div>
    );
  }

  const display = editMode ? editTurf! : turf;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      {/* ── Arena Selector Strip ── */}
      {allTurfs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {allTurfs.map((t) => {
            const isSelected = t.id === turf.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTurfId(t.id);
                  setTurf(t);
                  setEditTurf(t);
                  setEditMode(false);
                }}
                className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-elevated text-text-primary border-accent/60'
                    : 'bg-card text-text-secondary border-border hover:text-text-primary'
                }`}
              >
                <span>{t.name}</span>
                {t.approvalStatus === 'PENDING_REVIEW' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                    Pending
                  </span>
                )}
                {t.approvalStatus === 'REJECTED' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-danger-subtle text-danger">
                    Rejected
                  </span>
                )}
              </button>
            );
          })}
          <Link
            href="/setup-turf?mode=new"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border border-dashed border-border text-accent hover:border-accent/60 no-underline"
          >
            + Add arena
          </Link>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-medium text-text-primary">
            My Arena
          </h1>
          <div className="text-xs text-text-secondary mt-1">
            {turf.city} · {turf.location}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="text-xs text-purple font-medium bg-purple-subtle border border-purple/30 px-3 py-1.5 rounded-md">
              Saved
            </span>
          )}
          {error && (
            <span className="text-xs text-danger font-medium bg-danger-subtle border border-danger/30 px-3 py-1.5 rounded-md">
              {error}
            </span>
          )}
          {editMode ? (
            <>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="h-9 px-4 rounded-lg text-xs font-semibold bg-accent text-[#111312] hover:bg-[#FF6E73] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-elevated border border-border text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className="h-9 px-4 rounded-lg text-xs font-medium bg-elevated border border-border text-text-primary hover:border-white/20 cursor-pointer"
            >
              Edit Arena
            </button>
          )}
        </div>
      </div>

      {/* ── Tab Switcher ── */}
      <div className="inline-flex w-full sm:w-auto gap-1 bg-surface border border-border rounded-lg p-1">
        {(['details', 'photos', 'amenities'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`flex-1 sm:flex-none h-8 px-4 rounded-md text-xs font-medium capitalize cursor-pointer transition-[color,background-color] duration-150 ${
              activeTab === tab
                ? 'bg-elevated text-text-primary border border-border'
                : 'bg-transparent text-text-secondary hover:text-text-primary border border-transparent'
            }`}
          >
            {tab === 'amenities' ? 'facilities' : tab}
          </button>
        ))}
      </div>

      {/* ── Details Tab ── */}
      {activeTab === 'details' && (
        <div className="space-y-4 animate-fade-in">
          {/* Status Toggle */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-text-primary">Turf Status</div>
                <div className="text-xs text-text-secondary mt-0.5">
                  {display.isActive ? 'Visible to players' : 'Hidden from players'}
                </div>
              </div>
              <button
                onClick={() => editMode && set('isActive', !display.isActive)}
                className={`relative w-12 h-6 rounded-full transition-all duration-300 ${display.isActive ? 'bg-accent shadow-[0_0_12px_rgba(255,90,95,0.4)]' : 'bg-elevated border border-border'
                  } ${editMode ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
              >
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-300 ${display.isActive ? 'left-6' : 'left-0.5'}`} />
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Rating', value: turf.rating.toFixed(1), sub: `${turf.reviewCount} reviews` },
              { label: 'Price / hr', value: `₹${turf.pricePerHour.toLocaleString('en-IN')}`, sub: 'per hour' },
              { label: 'Hours', value: `${turf.openHour}:00–${turf.closeHour}:00`, sub: 'operating hours' },
            ].map((stat) => (
              <div key={stat.label} className="bg-card border border-border rounded-xl p-3.5 text-center">
                <div className="font-mono text-text-primary font-medium tabular-nums">{stat.value}</div>
                <div className="text-[11px] text-text-muted mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>

          {/* Basic Info */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-medium text-text-primary mb-2">Basic information</div>
            {[
              { label: 'Arena Name', key: 'name' as const, type: 'text', placeholder: 'e.g. Kickoff Arena' },
              { label: 'Tagline', key: 'tagline' as const, type: 'text', placeholder: 'e.g. Premium 5-a-side Football Turf' },
              { label: 'City', key: 'city' as const, type: 'text', placeholder: 'e.g. Dehradun' },
              { label: 'Location / Area', key: 'location' as const, type: 'text', placeholder: 'e.g. Balawala' },
              { label: 'Full Address', key: 'address' as const, type: 'text', placeholder: 'e.g. Sector 5, Near Ring Road, Balawala' },
              { label: 'Location URL (Google Maps Link)', key: 'mapUrl' as const, type: 'text', placeholder: 'https://maps.google.com/?q=... or https://goo.gl/maps/...' },
              { label: 'Description', key: 'description' as const, type: 'textarea', placeholder: 'Tell players about your arena...' },
            ].map(({ label, key, type, placeholder }) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
                    {label}
                  </label>
                  {key === 'mapUrl' && display.mapUrl && (
                    <a
                      href={display.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-accent hover:underline flex items-center gap-1 font-semibold"
                    >
                      <span>📍 Open Map</span>
                      <span className="text-xs">↗</span>
                    </a>
                  )}
                </div>
                {type === 'textarea' ? (
                  <textarea
                    rows={3}
                    disabled={!editMode}
                    placeholder={placeholder}
                    value={(display[key] as string) ?? ''}
                    onChange={(e) => set(key, e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none resize-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                ) : (
                  <input
                    type="text"
                    disabled={!editMode}
                    placeholder={placeholder}
                    value={(display[key] as string) ?? ''}
                    onChange={(e) => set(key, e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                )}
                {key === 'mapUrl' && !editMode && !display.mapUrl && (
                  <p className="text-[11px] text-text-muted mt-1 italic">
                    Not provided yet. Click &quot;Edit Details&quot; to add a Google Maps link anytime.
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Specs */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">📐 Specifications</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Surface</label>
                <select
                  disabled={!editMode}
                  value={display.surface}
                  onChange={(e) => set('surface', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                >
                  {SURFACE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Format</label>
                <select
                  disabled={!editMode}
                  value={display.size}
                  onChange={(e) => set('size', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                >
                  {SIZE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              {[
                { label: 'Dimensions', key: 'dimensions' as const },
                { label: 'Capacity', key: 'capacity' as const },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">{label}</label>
                  <input
                    type="text"
                    disabled={!editMode}
                    value={(display[key] as string) ?? ''}
                    onChange={(e) => set(key, e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Number of courts */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">🎛️ Number of Courts/Grounds</div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Number of Courts/Grounds
                </label>
                <div className="flex items-center justify-between gap-3 bg-elevated border border-border rounded-lg px-3 py-2">
                  <span className="text-xs text-text-secondary">
                    Separate hourly slot availability per court
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!editMode || (display.courtCount ?? 1) <= 1}
                      onClick={() => set('courtCount', Math.max(1, (display.courtCount ?? 1) - 1))}
                      className="w-8 h-8 rounded-md bg-card border border-border text-text-primary font-bold hover:border-accent disabled:opacity-40 cursor-pointer"
                      aria-label="Decrease courts"
                    >
                      −
                    </button>
                    <span className="font-mono text-sm font-semibold text-text-primary w-10 text-center tabular-nums">
                      {display.courtCount ?? 1}
                    </span>
                    <button
                      type="button"
                      disabled={!editMode || (display.courtCount ?? 1) >= 20}
                      onClick={() => set('courtCount', Math.min(20, (display.courtCount ?? 1) + 1))}
                      className="w-8 h-8 rounded-md bg-card border border-border text-text-primary font-bold hover:border-accent disabled:opacity-40 cursor-pointer"
                      aria-label="Increase courts"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing & Hours */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">💰 Pricing & Hours</div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Price / Hour (₹)</label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={display.pricePerHour}
                  onChange={(e) => set('pricePerHour', Number(e.target.value))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Opens (hr)</label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={display.openHour}
                  onChange={(e) => set('openHour', Number(e.target.value))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Closes (hr)</label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={display.closeHour}
                  onChange={(e) => set('closeHour', Number(e.target.value))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
            </div>
          </div>

          {/* Night / Floodlight Charge Notice */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
            <div>
              <div className="text-sm font-bold text-text-primary">💡 Night / Floodlight Charge Notice</div>
              <p className="text-xs text-text-secondary mt-0.5">
                Let players know if you charge extra for floodlights during evening/night slots. Shown above the time slot selector.
              </p>
            </div>
            <textarea
              rows={2}
              maxLength={300}
              disabled={!editMode}
              value={display.nightChargeNotice ?? ''}
              onChange={(e) => set('nightChargeNotice', e.target.value)}
              placeholder="e.g. Extra ₹100 or ₹200 will be charged after 6 PM / 7 PM for floodlight usage"
              className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent resize-none"
            />
          </div>

          {/* Sports */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="text-sm font-bold text-text-primary">⚽ Supported Sports</div>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...SPORT_OPTIONS, ...display.sports])).map((sport) => {
                const isSelected = display.sports.includes(sport);
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => editMode && toggleSport(sport)}
                    disabled={!editMode}
                    className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-all duration-200 ${isSelected
                      ? 'bg-accent-subtle text-accent border-border-accent'
                      : 'bg-elevated text-text-secondary border-border'
                      } ${editMode ? 'cursor-pointer hover:border-accent' : 'cursor-not-allowed opacity-70'}`}
                  >
                    {isSelected ? '✓ ' : ''}{sport}
                  </button>
                );
              })}
            </div>
            {editMode && editTurf && (
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customSportInput}
                  onChange={(e) => setCustomSportInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = customSportInput.trim().slice(0, 40);
                      if (!trimmed) return;
                      const canonical =
                        SPORT_OPTIONS.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                        editTurf.sports.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                        trimmed;
                      if (!editTurf.sports.includes(canonical)) {
                        set('sports', [...editTurf.sports, canonical]);
                      }
                      setCustomSportInput('');
                    }
                  }}
                  placeholder="Other sport (e.g. Pickleball, Tennis)"
                  maxLength={40}
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customSportInput.trim().slice(0, 40);
                    if (!trimmed) return;
                    const canonical =
                      SPORT_OPTIONS.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                      editTurf.sports.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                      trimmed;
                    if (!editTurf.sports.includes(canonical)) {
                      set('sports', [...editTurf.sports, canonical]);
                    }
                    setCustomSportInput('');
                  }}
                  disabled={!customSportInput.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-elevated border border-border text-text-primary hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  + Add
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Photos Tab ── */}
      {activeTab === 'photos' && (
        <div className="animate-fade-in space-y-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-bold text-text-primary">📷 Arena Media</div>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                display.images.length >= 8
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'bg-elevated text-text-muted border border-border'
              }`}>
                {display.images.length} / 8 uploaded
              </span>
            </div>

            {display.images.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">
                <div className="text-3xl mb-2">📸</div>
                No media yet. {editMode ? 'Add some below!' : 'Click Edit Turf to add photos.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
                {display.images.map((img, i) => {
                  const isVideo = isVideoUrl(img);
                  return (
                    <div key={i} className="relative group rounded-xl overflow-hidden aspect-video bg-black/50 border border-border flex items-center justify-center">
                      {isVideo ? (
                        <div className="relative w-full h-full bg-black/60 flex items-center justify-center">
                          <video src={img} className="w-full h-full object-contain" muted playsInline />
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <span className="w-10 h-10 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white">▶</span>
                          </div>
                        </div>
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={img} alt={`Arena media ${i + 1}`} className="w-full h-full object-contain" />
                      )}
                      {editMode && (
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            onClick={() => removeImage(i)}
                            className="w-8 h-8 rounded-full bg-danger text-white flex items-center justify-center text-sm hover:bg-red-600 transition-colors"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                      <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                        {isVideo && <span>🎥</span>}
                        {i === 0 ? 'Cover' : isVideo ? `Video ${i + 1}` : `Photo ${i + 1}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {editMode && (
              <>
                {display.images.length >= 8 ? (
                  <div className="mb-3 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-xs text-center font-medium">
                    ✅ Maximum 8 media items reached. Remove an item to upload or add another.
                  </div>
                ) : (
                  <>
                    {/* Cloudinary File Upload */}
                    <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-border rounded-xl py-5 px-4 cursor-pointer hover:border-accent transition-colors bg-elevated mb-3 group">
                      <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">
                        {uploadingImages ? '⏳' : '☁️'}
                      </span>
                      <span className="text-xs font-semibold text-text-secondary group-hover:text-accent transition-colors">
                        {uploadingImages ? 'Uploading to Cloudinary...' : 'Upload Photos / Videos to Cloudinary'}
                      </span>
                      <span className="text-[10px] text-text-muted mt-0.5">
                        Max 8 items · Supports JPG, PNG, WEBP, MP4 · Video must be under 10 MB
                      </span>
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        disabled={uploadingImages || display.images.length >= 8}
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>

                    {uploadWarning && (
                      <div className="mb-3 p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-xs">
                        {uploadWarning}
                      </div>
                    )}

                    <div className="text-[11px] text-text-muted text-center mb-2">— or paste a media URL —</div>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="https://example.com/photo.jpg or video.mp4"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addImage())}
                        className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-muted"
                      />
                      <button
                        onClick={addImage}
                        disabled={!imageUrlInput.trim() || display.images.length >= 8}
                        className="px-4 py-2.5 rounded-lg bg-accent text-white text-sm font-bold hover:bg-[#FF7A7F] transition-colors disabled:opacity-40"
                      >
                        Add
                      </button>
                    </div>
                  </>
                )}
                <div className="mt-2 text-xs text-text-muted">
                  💡 First photo will be the cover image. Max 8 total items. Videos must be under 10 MB.
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Facilities Tab ── */}
      {activeTab === 'amenities' && (
        <div className="animate-fade-in">
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="text-sm font-bold text-text-primary">✨ Facilities</div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {[
                ...AMENITY_OPTIONS,
                ...display.amenities.filter(
                  (a) => !AMENITY_OPTIONS.some((opt) => opt.label.toLowerCase() === a.label.toLowerCase())
                ),
              ].map(({ icon, label }) => {
                const isSelected = display.amenities.some((a) => a.label === label);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => editMode && toggleAmenity(label, icon)}
                    disabled={!editMode}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all duration-200 ${isSelected
                      ? 'bg-accent-subtle border-border-accent text-accent'
                      : 'bg-elevated border-border text-text-secondary'
                      } ${editMode ? 'cursor-pointer hover:border-accent' : 'cursor-not-allowed'}`}
                  >
                    <span className="text-lg shrink-0">{icon}</span>
                    <span className="text-sm font-medium">{label}</span>
                    {isSelected && <span className="ml-auto text-[10px] font-bold">✓</span>}
                  </button>
                );
              })}
            </div>
            {editMode && editTurf ? (
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customFacilityInput}
                  onChange={(e) => setCustomFacilityInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = customFacilityInput.trim().slice(0, 40);
                      if (!trimmed) return;
                      const preset = AMENITY_OPTIONS.find(
                        (opt) => opt.label.toLowerCase() === trimmed.toLowerCase()
                      );
                      const existing = editTurf.amenities.find(
                        (a) => a.label.toLowerCase() === trimmed.toLowerCase()
                      );
                      if (!existing) {
                        set('amenities', [
                          ...editTurf.amenities,
                          preset ?? { icon: '✨', label: trimmed },
                        ]);
                      }
                      setCustomFacilityInput('');
                    }
                  }}
                  placeholder="Other facility (e.g. Scoreboard, Locker Room)"
                  maxLength={40}
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customFacilityInput.trim().slice(0, 40);
                    if (!trimmed) return;
                    const preset = AMENITY_OPTIONS.find(
                      (opt) => opt.label.toLowerCase() === trimmed.toLowerCase()
                    );
                    const existing = editTurf.amenities.find(
                      (a) => a.label.toLowerCase() === trimmed.toLowerCase()
                    );
                    if (!existing) {
                      set('amenities', [
                        ...editTurf.amenities,
                        preset ?? { icon: '✨', label: trimmed },
                      ]);
                    }
                    setCustomFacilityInput('');
                  }}
                  disabled={!customFacilityInput.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-elevated border border-border text-text-primary hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  + Add
                </button>
              </div>
            ) : (
              <div className="mt-3 text-xs text-text-secondary">
                Click &quot;Edit&quot; to modify facilities.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
