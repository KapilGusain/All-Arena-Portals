'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOwnerAuth } from '@/lib/auth-context';
import { FaObjectGroup } from 'react-icons/fa';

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

type Step = 1 | 2 | 3 | 4;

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
  courtCount: string;
  openHour: string;
  closeHour: string;
  nightChargeNotice: string;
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
  courtCount: '1',
  openHour: '6',
  closeHour: '23',
  nightChargeNotice: '',
  sports: [],
  amenities: [],
  images: [],
};

export default function SetupTurfPage() {
  const router = useRouter();
  const { owner, loading: authLoading, refreshAuth } = useOwnerAuth();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<TurfForm>(INITIAL_FORM);
  const [imageUrl, setImageUrl] = useState('');
  const [customSport, setCustomSport] = useState('');
  const [customFacility, setCustomFacility] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState('');
  const [uploadWarning, setUploadWarning] = useState('');
  const [existingTurfId, setExistingTurfId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  // Load existing turf details if editing, or check auth
  useEffect(() => {
    if (authLoading) return;
    if (!owner) {
      router.replace('/login');
      return;
    }

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const isNewMode = params?.get('mode') === 'new';
    const targetTurfId = params?.get('turfId');

    if (isNewMode) {
      setLoadingInitial(false);
      return;
    }

    async function loadExistingTurf() {
      try {
        const url = targetTurfId
          ? `/api/turf?turfId=${encodeURIComponent(targetTurfId)}`
          : `/api/turf?ownerId=${owner?.id}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.turf) {
          // If already approved and no specific turfId was requested, redirect to dashboard
          if (data.turf.approvalStatus === 'APPROVED' && !targetTurfId) {
            router.replace('/dashboard');
            return;
          }

          // Pre-populate form for editing pending/rejected turf
          setForm({
            name: data.turf.name || '',
            tagline: data.turf.tagline || '',
            location: data.turf.location || '',
            city: data.turf.city || '',
            address: data.turf.address || '',
            mapUrl: data.turf.mapUrl || '',
            description: data.turf.description || '',
            surface: data.turf.surface || 'Artificial Turf',
            size: data.turf.size || '5-a-side',
            dimensions: data.turf.dimensions || '',
            capacity: data.turf.capacity || '',
            pricePerHour: String(data.turf.pricePerHour || ''),
            courtCount: String(data.turf.courtCount ?? 1),
            openHour: String(data.turf.openHour ?? 6),
            closeHour: String(data.turf.closeHour ?? 23),
            nightChargeNotice: data.turf.nightChargeNotice || '',
            sports: Array.isArray(data.turf.sports) ? data.turf.sports : [],
            amenities: Array.isArray(data.turf.amenities) ? data.turf.amenities : [],
            images: Array.isArray(data.turf.images) ? data.turf.images : [],
          });
          setExistingTurfId(data.turf.id);
          setIsEditing(true);
        }
      } catch (err) {
        console.error('Failed to load turf:', err);
      } finally {
        setLoadingInitial(false);
      }
    }

    loadExistingTurf();
  }, [owner, authLoading, router]);

  if (authLoading || loadingInitial || !owner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base text-text-muted text-sm">
        <div className="flex items-center gap-2">
          <span className="animate-spin text-accent">⚽</span> Loading arena setup...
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

  const isVideoUrl = (url: string) => {
    return /\.(mp4|webm|mov|mkv|avi|m4v)/i.test(url) || url.includes('/video/upload/');
  };

  const addImage = () => {
    if (!imageUrl.trim()) return;
    if (form.images.length >= 8) {
      setUploadWarning('⚠️ Maximum 8 media items allowed per arena.');
      return;
    }
    set('images', [...form.images, imageUrl.trim()]);
    setImageUrl('');
    setUploadWarning('');
  };

  const removeImage = (i: number) => {
    set('images', form.images.filter((_, idx) => idx !== i));
    setUploadWarning('');
  };

  // Handle file upload: uploads selected photos and videos to Cloudinary
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files ?? []);
    if (rawFiles.length === 0) return;
    setUploadWarning('');

    const currentCount = form.images.length;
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
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...data.urls].slice(0, 8),
        }));
      } else {
        setUploadWarning(
          data.error || 'Failed to upload media to Cloudinary. Please verify Cloudinary credentials in .env.'
        );
      }
    } catch (err) {
      console.error('Upload error:', err);
      setUploadWarning('Network error while uploading to Cloudinary.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Arena name is required';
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

  const validateStep3 = () => {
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
    } else if (step === 3) {
      const err = validateStep3();
      if (err) { setError(err); return; }
      setStep(4);
    }
  };

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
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
        courtCount: Number(form.courtCount) || 1,
        openHour: Number(form.openHour),
        closeHour: Number(form.closeHour),
        nightChargeNotice: form.nightChargeNotice.trim() || undefined,
        sports: form.sports,
        amenities: form.amenities,
        images: form.images,
      };

      let res: Response;
      if (existingTurfId) {
        res = await fetch('/api/turf', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: existingTurfId,
            resubmit: true,
            ...payload,
          }),
        });
      } else {
        res = await fetch('/api/turf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ownerId: owner.id,
            ...payload,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit arena registration');

      // Refresh full owner session so all turfs remain in sync
      await refreshAuth();

      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  // SUCCESS CONFIRMATION SCREEN
  if (submitted) {
    return (
      <div className="min-h-screen bg-base flex flex-col items-center justify-center p-4">
        <div className="max-w-lg w-full bg-elevated border border-border rounded-2xl p-8 text-center shadow-2xl space-y-6 animate-fade-in-up">
          <div className="w-20 h-20 rounded-full bg-accent/10 border border-accent/20 text-accent text-4xl flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(255,90,95,0.2)]">
            🎉
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-text-primary tracking-tight">
              Request for registering your arena is sent
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed">
              Your arena details for <span className="font-semibold text-accent">{form.name}</span> have been submitted to the platform admin for review and verification.
            </p>
          </div>

          <div className="bg-surface border border-border rounded-xl p-4 text-left text-xs space-y-2 text-text-secondary">
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Status:</span>
              <span className="px-2.5 py-0.5 rounded-full font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 text-[11px]">
                ⏳ Request sent for verification
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Arena Name:</span>
              <span className="font-semibold text-text-primary">{form.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Location:</span>
              <span>{form.location}, {form.city}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Hourly Rate:</span>
              <span className="font-semibold text-accent">₹{form.pricePerHour}/hr</span>
            </div>
          </div>

          <p className="text-xs text-text-secondary">
            Once approved by the admin, your arena will be listed on AllArena, and your owner management tools (My Turf, Slots, Bookings, Earnings) will automatically unlock!
          </p>

          <button
            onClick={() => router.push('/dashboard')}
            className="w-full py-3 px-5 rounded-xl bg-accent text-white font-display font-bold text-sm hover:bg-[#FF7A7F] transition-all shadow-[0_4px_20px_rgba(255,90,95,0.25)] cursor-pointer"
          >
            Go to Owner Dashboard →
          </button>
        </div>
      </div>
    );
  }

  const STEPS = [
    { num: 1, label: 'Basic Info' },
    { num: 2, label: 'Specs & Pricing' },
    { num: 3, label: 'Photos & Facilities' },
    { num: 4, label: 'Review & Confirm' },
  ];

  return (
    <div className="min-h-screen bg-base flex flex-col">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center text-white font-display font-black shadow-[0_0_16px_rgba(255,90,95,0.3)]">
            <FaObjectGroup size={14} />
          </div>
          <div>
            <div className="font-display font-bold text-text-primary text-sm leading-none">AllArena</div>
            <div className="text-[10px] text-text-secondary mt-0.5">
              {isEditing ? 'Edit Arena Request' : 'Arena Registration'} · Step {step} of 4
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-xs text-text-muted hover:text-text-primary transition-colors"
          >
            Dashboard
          </button>
          <div className="text-xs text-text-secondary">
            Hi, {owner.name.split(' ')[0]} 👋
          </div>
        </div>
      </div>

      <div className="flex-1 p-4 md:p-6 max-w-2xl mx-auto w-full">
        {/* Step Progress */}
        <div className="flex items-center gap-2 mb-6">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2 flex-1">
              <div className="flex items-center gap-2 flex-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border-2 transition-all duration-300 ${
                  step > s.num
                    ? 'bg-accent border-accent text-white'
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
          <span className="text-xl">{isEditing ? '✏️' : '🏟️'}</span>
          <div>
            <div className="text-sm font-bold text-accent">
              {isEditing ? 'Editing Your Arena Details' : `Welcome aboard, ${owner.name.split(' ')[0]}!`}
            </div>
            <div className="text-xs text-text-secondary mt-0.5">
              {isEditing
                ? 'Make any updates to your arena details. Once confirmed, your updated request will be reviewed by the admin.'
                : 'Fill in your arena details and confirm before sending for admin verification.'}
            </div>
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
                  Turf / Arena Name <span className="text-danger normal-case font-normal">*</span>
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
                  Google Maps Link
                </label>
                <input
                  type="url"
                  placeholder="https://maps.google.com/?q=..."
                  value={form.mapUrl}
                  onChange={(e) => set('mapUrl', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <p className="text-[11px] text-text-secondary mt-1">
                  📍 Paste a Google Maps link so players can locate your arena.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Tell players what makes your arena special..."
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Specs & Pricing */}
        {step === 2 && (
          <div className="space-y-4 animate-fade-in">
            {/* Specs */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="text-sm font-bold text-text-primary">📐 Arena Specifications</div>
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
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Number of Courts
                  </label>
                  <div className="flex items-center justify-between gap-3 bg-elevated border border-border rounded-lg px-3 py-2">
                    <div className="text-xs text-text-secondary">
                      Each court gets separate hourly slot availability
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          set('courtCount', String(Math.max(1, (Number(form.courtCount) || 1) - 1)))
                        }
                        disabled={(Number(form.courtCount) || 1) <= 1}
                        className="w-8 h-8 rounded-md bg-card border border-border text-text-primary font-bold hover:border-accent disabled:opacity-40 cursor-pointer"
                        aria-label="Decrease courts"
                      >
                        −
                      </button>
                      <span className="font-mono text-sm font-semibold text-text-primary w-10 text-center tabular-nums">
                        {Number(form.courtCount) || 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          set('courtCount', String(Math.min(20, (Number(form.courtCount) || 1) + 1)))
                        }
                        disabled={(Number(form.courtCount) || 1) >= 20}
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
              <div className="pt-2 border-t border-border/60">
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1">
                  💡 Night / Floodlight Charge Notice (Optional)
                </label>
                <p className="text-[11px] text-text-muted mb-2">
                  Shown to players above the timing selection interface.
                </p>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={form.nightChargeNotice}
                  onChange={(e) => set('nightChargeNotice', e.target.value)}
                  placeholder="e.g. Extra ₹100 or ₹200 will be charged after 6 PM / 7 PM for floodlight usage"
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors resize-none"
                />
              </div>
            </div>

            {/* Sports */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-3">
              <div className="text-sm font-bold text-text-primary">
                ⚽ Supported Sports <span className="text-danger text-xs font-normal">*</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...SPORT_OPTIONS, ...form.sports])).map((sport) => {
                  const isSelected = form.sports.includes(sport);
                  return (
                    <button
                      key={sport}
                      type="button"
                      onClick={() => toggleSport(sport)}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-all duration-200 cursor-pointer ${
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
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customSport}
                  onChange={(e) => setCustomSport(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = customSport.trim().slice(0, 40);
                      if (!trimmed) return;
                      const canonical =
                        SPORT_OPTIONS.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                        form.sports.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                        trimmed;
                      if (!form.sports.includes(canonical)) {
                        set('sports', [...form.sports, canonical]);
                      }
                      setCustomSport('');
                    }
                  }}
                  placeholder="Other sport (e.g. Pickleball, Tennis)"
                  maxLength={40}
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customSport.trim().slice(0, 40);
                    if (!trimmed) return;
                    const canonical =
                      SPORT_OPTIONS.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                      form.sports.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
                      trimmed;
                    if (!form.sports.includes(canonical)) {
                      set('sports', [...form.sports, canonical]);
                    }
                    setCustomSport('');
                  }}
                  disabled={!customSport.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-elevated border border-border text-text-primary hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Photos & Amenities */}
        {step === 3 && (
          <div className="space-y-4 animate-fade-in">
            {/* Photos & Videos */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-bold text-text-primary">📷 Arena Media</div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  form.images.length >= 8
                    ? 'bg-danger/10 text-danger border border-danger/30'
                    : 'bg-elevated text-text-secondary border border-border'
                }`}>
                  {form.images.length} / 8 uploaded
                </span>
              </div>

              {form.images.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
                  {form.images.map((mediaUrl, i) => {
                    const isVid = isVideoUrl(mediaUrl);
                    return (
                      <div key={i} className="relative group rounded-xl overflow-hidden aspect-video bg-black/50 border border-border flex items-center justify-center">
                        {isVid ? (
                          <video src={mediaUrl} className="w-full h-full object-contain" muted playsInline />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaUrl} alt={`Media ${i + 1}`} className="w-full h-full object-contain" />
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => removeImage(i)}
                            className="w-8 h-8 rounded-full bg-danger text-white flex items-center justify-center text-sm cursor-pointer shadow-lg hover:scale-110 transition-transform"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="absolute top-2 left-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                          {isVid ? '🎬 Video' : i === 0 ? 'Cover' : `Photo ${i + 1}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* File Upload Area (Cloudinary) */}
              {form.images.length < 8 ? (
                <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-border rounded-xl py-6 px-4 cursor-pointer hover:border-accent transition-colors bg-elevated mb-3 group">
                  <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">
                    {uploadingImages ? '⏳' : '☁️'}
                  </span>
                  <span className="text-sm font-semibold text-text-secondary group-hover:text-accent transition-colors">
                    {uploadingImages ? 'Uploading to Cloudinary...' : 'Upload photos or video to Cloudinary'}
                  </span>
                  <span className="text-[11px] text-text-muted mt-1 text-center">
                    Max 8 items · Supports JPG, PNG, WEBP, MP4 · Video must be under 10 MB
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    disabled={uploadingImages}
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </label>
              ) : (
                <div className="py-3 px-4 bg-accent-subtle/40 border border-border-accent rounded-xl text-center text-xs text-text-secondary mb-3">
                  ✅ Maximum 8 media items reached. Remove an item to upload another.
                </div>
              )}

              {uploadWarning && (
                <div className="mb-3 p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-xs">
                  {uploadWarning}
                </div>
              )}

              {/* OR: URL input */}
              {form.images.length < 8 && (
                <>
                  <div className="text-[11px] text-text-secondary text-center mb-2">— or paste a media URL —</div>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      placeholder="Paste image/video URL (https://...)"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addImage())}
                      className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                    />
                    <button
                      type="button"
                      onClick={addImage}
                      disabled={!imageUrl.trim()}
                      className="px-4 py-2.5 rounded-lg bg-accent text-white text-sm font-bold hover:bg-[#FF7A7F] transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </>
              )}
              <div className="text-[11px] text-text-secondary mt-2">
                💡 First photo becomes the cover image.
              </div>
            </div>

            {/* Facilities */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-3">
              <div className="text-sm font-bold text-text-primary">✨ Facilities</div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {[
                  ...AMENITY_OPTIONS,
                  ...form.amenities.filter(
                    (a) => !AMENITY_OPTIONS.some((opt) => opt.label.toLowerCase() === a.label.toLowerCase())
                  ),
                ].map(({ icon, label }) => {
                  const isSelected = form.amenities.some((a) => a.label === label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleAmenity(label, icon)}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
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
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customFacility}
                  onChange={(e) => setCustomFacility(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = customFacility.trim().slice(0, 40);
                      if (!trimmed) return;
                      const preset = AMENITY_OPTIONS.find(
                        (opt) => opt.label.toLowerCase() === trimmed.toLowerCase()
                      );
                      const existing = form.amenities.find(
                        (a) => a.label.toLowerCase() === trimmed.toLowerCase()
                      );
                      if (!existing) {
                        set('amenities', [
                          ...form.amenities,
                          preset ?? { icon: '✨', label: trimmed },
                        ]);
                      }
                      setCustomFacility('');
                    }
                  }}
                  placeholder="Other facility (e.g. Scoreboard, Locker Room)"
                  maxLength={40}
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customFacility.trim().slice(0, 40);
                    if (!trimmed) return;
                    const preset = AMENITY_OPTIONS.find(
                      (opt) => opt.label.toLowerCase() === trimmed.toLowerCase()
                    );
                    const existing = form.amenities.find(
                      (a) => a.label.toLowerCase() === trimmed.toLowerCase()
                    );
                    if (!existing) {
                      set('amenities', [
                        ...form.amenities,
                        preset ?? { icon: '✨', label: trimmed },
                      ]);
                    }
                    setCustomFacility('');
                  }}
                  disabled={!customFacility.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-elevated border border-border text-text-primary hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review & Confirm */}
        {step === 4 && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
              {/* Cover Image or Placeholder */}
              <div className="relative h-44 bg-black/60 overflow-hidden flex items-center justify-center">
                {form.images.length > 0 ? (
                  isVideoUrl(form.images[0]) ? (
                    <video src={form.images[0]} className="w-full h-full object-contain" muted playsInline autoPlay loop />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.images[0]} alt={form.name} className="w-full h-full object-contain" />
                  )
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl text-text-muted">
                    🏟️
                  </div>
                )}
                <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    Awaiting Verification
                  </span>
                  <h2 className="text-xl font-bold text-white mt-1 truncate">{form.name || 'Unnamed Arena'}</h2>
                  {form.tagline && <p className="text-xs text-white/80 truncate">{form.tagline}</p>}
                </div>
              </div>

              {/* Review Sections */}
              <div className="p-5 space-y-4 text-xs">
                {/* Location & Address */}
                <div className="bg-elevated border border-border rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-text-primary text-sm flex items-center gap-2">
                    <span>📍</span> Location &amp; Contact
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-text-secondary">
                    <div><span className="text-text-secondary">City:</span> {form.city}</div>
                    <div><span className="text-text-secondary">Area:</span> {form.location}</div>
                  </div>
                  {form.address && (
                    <div className="text-text-secondary">
                      <span className="text-text-secondary">Address:</span> {form.address}
                    </div>
                  )}
                  {form.mapUrl && (
                    <div className="text-text-secondary truncate">
                      <span className="text-text-secondary">Map:</span>{' '}
                      <a href={form.mapUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                        {form.mapUrl}
                      </a>
                    </div>
                  )}
                </div>

                {/* Specs & Pricing */}
                <div className="bg-elevated border border-border rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-text-primary text-sm flex items-center gap-2">
                    <span>📐</span> Specifications &amp; Pricing
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-text-secondary">
                    <div><span className="text-text-secondary">Surface:</span> {form.surface}</div>
                    <div><span className="text-text-secondary">Format:</span> {form.size}</div>
                    <div><span className="text-text-secondary">Rate:</span> <strong className="text-accent">₹{form.pricePerHour}/hr</strong></div>
                    <div><span className="text-text-secondary">Hours:</span> {form.openHour}:00 – {form.closeHour}:00</div>
                    {form.dimensions && <div><span className="text-text-secondary">Dimensions:</span> {form.dimensions}</div>}
                    {form.capacity && <div><span className="text-text-secondary">Capacity:</span> {form.capacity}</div>}
                  </div>
                </div>

                {/* Sports */}
                <div className="bg-elevated border border-border rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-text-primary text-sm flex items-center gap-2">
                    <span>⚽</span> Sports Supported ({form.sports.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {form.sports.length > 0 ? (
                      form.sports.map((sport) => (
                        <span key={sport} className="px-2 py-0.5 rounded-md bg-accent-subtle text-accent border border-border-accent font-semibold text-[11px]">
                          {sport}
                        </span>
                      ))
                    ) : (
                      <span className="text-text-muted">No sports selected</span>
                    )}
                  </div>
                </div>

                {/* Facilities */}
                <div className="bg-elevated border border-border rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-text-primary text-sm flex items-center gap-2">
                    <span>✨</span> Facilities ({form.amenities.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {form.amenities.length > 0 ? (
                      form.amenities.map((a) => (
                        <span key={a.label} className="px-2 py-0.5 rounded-md bg-card border border-border text-text-secondary text-[11px] flex items-center gap-1">
                          <span>{a.icon}</span>
                          <span>{a.label}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-text-muted">None specified</span>
                    )}
                  </div>
                </div>

                {/* Photos Count */}
                <div className="bg-elevated border border-border rounded-xl p-3.5 flex items-center justify-between text-text-secondary">
                  <span className="font-bold text-text-primary text-sm flex items-center gap-2">
                    <span>📷</span> Photos
                  </span>
                  <span>{form.images.length} photo(s) uploaded</span>
                </div>
              </div>
            </div>

            {/* Confirmation Note */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-xs text-amber-300 leading-relaxed">
              ⚠️ <strong>Please review carefully before confirming.</strong> After you confirm, this request will be sent to the AllArena admin team for verification. You can modify these details anytime using the &quot;Edit Request&quot; option on your dashboard while under review.
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex gap-3 mt-6">
          {step > 1 && (
            <button
              type="button"
              onClick={() => { setStep((s) => (s - 1) as Step); setError(''); }}
              className="px-5 py-3 rounded-xl bg-elevated border border-border text-text-secondary font-semibold text-sm hover:text-text-primary transition-colors cursor-pointer"
            >
              ← Back
            </button>
          )}
          <button
            id={step === 4 ? 'btn-confirm-submit-turf' : 'btn-next-step'}
            type="button"
            onClick={step === 4 ? handleSubmit : goNext}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl bg-accent hover:bg-[#FF7A7F] text-white font-display font-bold text-sm transition-all duration-200 shadow-[0_4px_20px_rgba(255,90,95,0.25)] disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Submitting request...'
              : step === 4
              ? isEditing ? '✅ Confirm & Update Request' : '🚀 Confirm & Send Request to Admin'
              : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
}
