'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';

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

type Step = 1 | 2 | 3;

interface TurfForm {
  name: string;
  tagline: string;
  location: string;
  city: string;
  address: string;
  mapUrl: string;
  description: string;
  surface: string;
  size: string;
  dimensions: string;
  capacity: string;
  pricePerHour: string;
  openHour: string;
  closeHour: string;
  sports: string[];
  amenities: { icon: string; label: string }[];
  images: string[];
}

const INITIAL_FORM: TurfForm = {
  name: '',
  tagline: '',
  location: '',
  city: '',
  address: '',
  mapUrl: '',
  description: '',
  surface: 'Artificial Turf',
  size: '5-a-side',
  dimensions: '',
  capacity: '',
  pricePerHour: '',
  openHour: '6',
  closeHour: '23',
  sports: [],
  amenities: [],
  images: [],
};

export default function SetupTurfPage() {
  const router = useRouter();
  const { owner, loading: authLoading, refreshSession } = useOwnerAuth();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<TurfForm>(INITIAL_FORM);
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [uploadWarning, setUploadWarning] = useState('');

  // Redirect if not logged in, not approved, or already has a turf
  useEffect(() => {
    if (!authLoading) {
      if (!owner) {
        router.push('/login');
      } else if (owner.status !== 'APPROVED') {
        router.push('/dashboard');
      } else if (owner.turfs.length > 0) {
        router.push('/dashboard');
      }
    }
  }, [owner, authLoading, router]);

  if (authLoading || !owner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base text-text-muted text-sm">
        <div className="flex items-center gap-2">
          <span className="animate-spin text-accent">⚽</span> Loading...
        </div>
      </div>
    );
  }

  const set = (key: keyof TurfForm, value: TurfForm[keyof TurfForm]) =>
    setForm((p) => ({ ...p, [key]: value }));

  const toggleSport = (sport: string) =>
    set('sports', form.sports.includes(sport)
      ? form.sports.filter((s) => s !== sport)
      : [...form.sports, sport]);

  const toggleAmenity = (label: string, icon: string) => {
    const exists = form.amenities.find((a) => a.label === label);
    set('amenities', exists
      ? form.amenities.filter((a) => a.label !== label)
      : [...form.amenities, { icon, label }]);
  };

  const addImage = () => {
    if (!imageUrl.trim()) return;
    set('images', [...form.images, imageUrl.trim()]);
    setImageUrl('');
  };

  const removeImage = (i: number) =>
    set('images', form.images.filter((_, idx) => idx !== i));

  // Handle file upload: converts selected files to base64 data URLs
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    setUploadWarning('');
    const oversized = files.filter((f) => f.size > 5 * 1024 * 1024);
    if (oversized.length > 0) {
      setUploadWarning(`⚠️ ${oversized.length} file(s) exceed 5 MB and were skipped.`);
    }
    const validFiles = files.filter((f) => f.size <= 5 * 1024 * 1024);
    validFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          setForm((prev) => ({ ...prev, images: [...prev.images, dataUrl] }));
        }
      };
      reader.readAsDataURL(file);
    });
    // Reset file input so same file can be re-selected
    e.target.value = '';
  };

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Turf name is required';
    if (!form.location.trim()) return 'Location is required';
    if (!form.city.trim()) return 'City is required';
    return '';
  };

  const validateStep2 = () => {
    if (!form.pricePerHour || isNaN(Number(form.pricePerHour)) || Number(form.pricePerHour) <= 0)
      return 'Valid price per hour is required';
    if (Number(form.openHour) >= Number(form.closeHour))
      return 'Closing hour must be after opening hour';
    if (form.sports.length === 0) return 'Select at least one sport';
    return '';
  };

  const goNext = () => {
    setError('');
    if (step === 1) {
      const err = validateStep1();
      if (err) { setError(err); return; }
      setStep(2);
    } else if (step === 2) {
      const err = validateStep2();
      if (err) { setError(err); return; }
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/turf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: owner.id,
          name: form.name.trim(),
          tagline: form.tagline.trim() || undefined,
          location: form.location.trim(),
          city: form.city.trim(),
          address: form.address.trim() || undefined,
          mapUrl: form.mapUrl.trim() || undefined,
          description: form.description.trim() || undefined,
          surface: form.surface,
          size: form.size,
          dimensions: form.dimensions.trim() || undefined,
          capacity: form.capacity.trim() || undefined,
          pricePerHour: Number(form.pricePerHour),
          openHour: Number(form.openHour),
          closeHour: Number(form.closeHour),
          sports: form.sports,
          amenities: form.amenities,
          images: form.images,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create turf');

      // Update session with new turf
      refreshSession({ turfs: [{ id: data.turf.id, name: data.turf.name }] });
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const STEPS = [
    { num: 1, label: 'Basic Info' },
    { num: 2, label: 'Specs & Pricing' },
    { num: 3, label: 'Photos & Amenities' },
  ];

  return (
    <div className="min-h-screen bg-base flex flex-col">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center text-black font-black text-sm">
            🏟️
          </div>
          <div>
            <div className="font-display font-bold text-text-primary text-sm">Turf Setup</div>
            <div className="text-[10px] text-text-muted">Step {step} of 3</div>
          </div>
        </div>
        <div className="text-xs text-text-muted">
          Hi, {owner.name.split(' ')[0]} 👋
        </div>
      </div>

      <div className="flex-1 p-4 md:p-6 max-w-2xl mx-auto w-full">
        {/* Step Progress */}
        <div className="flex items-center gap-2 mb-6">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2 flex-1">
              <div className={`flex items-center gap-2 flex-1 ${i < STEPS.length - 1 ? '' : ''}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border-2 transition-all duration-300 ${
                  step > s.num
                    ? 'bg-accent border-accent text-black'
                    : step === s.num
                    ? 'border-accent text-accent bg-accent/10'
                    : 'border-border text-text-muted bg-elevated'
                }`}>
                  {step > s.num ? '✓' : s.num}
                </div>
                <span className={`text-xs font-semibold hidden sm:block ${step === s.num ? 'text-text-primary' : 'text-text-muted'}`}>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-0.5 flex-1 mx-1 rounded transition-all duration-300 ${step > s.num ? 'bg-accent' : 'bg-border'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Intro Banner */}
        <div className="bg-accent/5 border border-accent/20 rounded-xl px-4 py-3 mb-5 flex items-start gap-3">
          <span className="text-xl">🎉</span>
          <div>
            <div className="text-sm font-bold text-accent">Welcome aboard, {owner.name.split(' ')[0]}!</div>
            <div className="text-xs text-text-secondary mt-0.5">Let&apos;s set up your turf so players can discover and book it.</div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs">
            ⚠️ {error}
          </div>
        )}

        {/* STEP 1: Basic Info */}
        {step === 1 && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="text-sm font-bold text-text-primary">📌 Basic Information</div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Turf Name <span className="text-danger normal-case font-normal">*</span>
                </label>
                <input
                  id="turf-name"
                  type="text"
                  placeholder="e.g. Green Arena Sports Hub"
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Tagline
                </label>
                <input
                  type="text"
                  placeholder="e.g. Premium Sports Facility in the City"
                  value={form.tagline}
                  onChange={(e) => set('tagline', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    City <span className="text-danger">*</span>
                  </label>
                  <input
                    id="turf-city"
                    type="text"
                    placeholder="e.g. Noida"
                    value={form.city}
                    onChange={(e) => set('city', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Area / Location <span className="text-danger">*</span>
                  </label>
                  <input
                    id="turf-location"
                    type="text"
                    placeholder="e.g. Sector 18"
                    value={form.location}
                    onChange={(e) => set('location', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Full Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. Plot 45, Block B, Sector 18, Noida, UP 201301"
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Location Link (Google Maps)
                </label>
                <input
                  type="url"
                  placeholder="https://maps.google.com/?q=..."
                  value={form.mapUrl}
                  onChange={(e) => set('mapUrl', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <p className="text-[11px] text-text-muted mt-1">
                  📍 Paste a Google Maps link so players can find your turf easily.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Tell players what makes your turf special..."
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Specs & Pricing  */}
        {step === 2 && (
          <div className="space-y-4 animate-fade-in">
            {/* Specs */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="text-sm font-bold text-text-primary">📐 Turf Specifications</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Surface Type
                  </label>
                  <select
                    value={form.surface}
                    onChange={(e) => set('surface', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors"
                  >
                    {SURFACE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Format (Size)
                  </label>
                  <select
                    value={form.size}
                    onChange={(e) => set('size', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors"
                  >
                    {SIZE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 60m × 40m"
                    value={form.dimensions}
                    onChange={(e) => set('dimensions', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Capacity
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 14 players"
                    value={form.capacity}
                    onChange={(e) => set('capacity', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Pricing & Hours */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="text-sm font-bold text-text-primary">💰 Pricing & Hours</div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Price / Hour (₹) <span className="text-danger">*</span>
                  </label>
                  <input
                    id="turf-price"
                    type="number"
                    min="1"
                    placeholder="e.g. 1200"
                    value={form.pricePerHour}
                    onChange={(e) => set('pricePerHour', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Opens (hour)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={form.openHour}
                    onChange={(e) => set('openHour', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Closes (hour)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={form.closeHour}
                    onChange={(e) => set('closeHour', e.target.value)}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors"
                  />
                </div>
              </div>
              {form.pricePerHour && (
                <div className="text-xs text-text-secondary bg-elevated border border-border rounded-lg px-3 py-2">
                  💡 Preview: ₹{Number(form.pricePerHour).toLocaleString('en-IN')} / hr · {form.openHour}:00 – {form.closeHour}:00
                </div>
              )}
            </div>

            {/* Sports */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="text-sm font-bold text-text-primary mb-3">
                ⚽ Supported Sports <span className="text-danger text-xs font-normal">*</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SPORT_OPTIONS.map((sport) => {
                  const isSelected = form.sports.includes(sport);
                  return (
                    <button
                      key={sport}
                      type="button"
                      onClick={() => toggleSport(sport)}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-all duration-200 ${
                        isSelected
                          ? 'bg-accent-subtle text-accent border-border-accent'
                          : 'bg-elevated text-text-secondary border-border hover:border-accent'
                      }`}
                    >
                      {isSelected ? '✓ ' : ''}{sport}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/*  STEP 3: Photos & Amenities  */}
        {step === 3 && (
          <div className="space-y-4 animate-fade-in">
            {/* Photos */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="text-sm font-bold text-text-primary mb-3">📷 Turf Photos</div>

              {form.images.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
                  {form.images.map((img, i) => (
                    <div key={i} className="relative group rounded-xl overflow-hidden aspect-video bg-elevated">
                      <img src={img} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={() => removeImage(i)}
                          className="w-8 h-8 rounded-full bg-danger text-white flex items-center justify-center text-sm"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full">
                        {i === 0 ? 'Cover' : `Photo ${i + 1}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* File Upload Area */}
              <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-border rounded-xl py-6 px-4 cursor-pointer hover:border-accent transition-colors bg-elevated mb-3 group">
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">📁</span>
                <span className="text-sm font-semibold text-text-secondary group-hover:text-accent transition-colors">
                  Click to upload photos from device
                </span>
                <span className="text-[11px] text-text-muted mt-1">Supports JPG, PNG, WEBP · Max 5 MB each</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>

              {uploadWarning && (
                <div className="mb-3 p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-xs">
                  {uploadWarning}
                </div>
              )}

              {/* OR: URL input */}
              <div className="text-[11px] text-text-muted text-center mb-2">— or paste a URL —</div>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="Paste image URL (https://...)"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addImage())}
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <button
                  type="button"
                  onClick={addImage}
                  disabled={!imageUrl.trim()}
                  className="px-4 py-2.5 rounded-lg bg-accent text-black text-sm font-bold hover:bg-[#1aff88] transition-colors disabled:opacity-40"
                >
                  Add
                </button>
              </div>
              <div className="text-[11px] text-text-muted mt-2">
                💡 First photo becomes the cover image. You can update these anytime in My Turf.
              </div>
            </div>

            {/* Amenities */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="text-sm font-bold text-text-primary mb-3">✨ Amenities</div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {AMENITY_OPTIONS.map(({ icon, label }) => {
                  const isSelected = form.amenities.some((a) => a.label === label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleAmenity(label, icon)}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all duration-200 ${
                        isSelected
                          ? 'bg-accent-subtle border-border-accent text-accent'
                          : 'bg-elevated border-border text-text-secondary hover:border-accent'
                      }`}
                    >
                      <span className="text-lg shrink-0">{icon}</span>
                      <span className="text-sm font-medium">{label}</span>
                      {isSelected && <span className="ml-auto text-[10px] font-bold">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary Preview */}
            <div className="bg-elevated border border-border rounded-xl p-4 text-xs text-text-secondary space-y-1.5">
              <div className="font-bold text-text-primary text-sm mb-2">📋 Summary</div>
              <div><span className="text-text-muted">Name:</span> {form.name}</div>
              <div><span className="text-text-muted">Location:</span> {form.location}, {form.city}</div>
              <div><span className="text-text-muted">Surface:</span> {form.surface} · {form.size}</div>
              <div><span className="text-text-muted">Price:</span> ₹{Number(form.pricePerHour).toLocaleString('en-IN')} / hr</div>
              <div><span className="text-text-muted">Sports:</span> {form.sports.join(', ') || '—'}</div>
              <div><span className="text-text-muted">Photos:</span> {form.images.length}</div>
              <div><span className="text-text-muted">Amenities:</span> {form.amenities.map((a) => a.label).join(', ') || '—'}</div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex gap-3 mt-6">
          {step > 1 && (
            <button
              type="button"
              onClick={() => { setStep((s) => (s - 1) as Step); setError(''); }}
              className="px-5 py-3 rounded-xl bg-elevated border border-border text-text-secondary font-semibold text-sm hover:text-text-primary transition-colors"
            >
              ← Back
            </button>
          )}
          <button
            id={step === 3 ? 'btn-create-turf' : 'btn-next-step'}
            type="button"
            onClick={step === 3 ? handleSubmit : goNext}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl bg-accent hover:bg-[#1aff88] text-black font-display font-bold text-sm transition-all duration-200 shadow-[0_4px_20px_rgba(0,230,118,0.25)] disabled:opacity-50"
          >
            {submitting
              ? 'Creating turf...'
              : step === 3
              ? '🚀 Create My Turf'
              : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
}
