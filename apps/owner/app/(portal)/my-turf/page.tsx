'use client';

import { useState } from 'react';
import { OWNER_TURF, formatCurrency } from '@/lib/data';

const SURFACE_OPTIONS = ['Natural Grass', 'Artificial Turf', 'Synthetic'];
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

export default function MyTurfPage() {
  const [editMode, setEditMode] = useState(false);
  const [turf, setTurf] = useState(OWNER_TURF);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'photos' | 'amenities'>('details');

  const handleSave = () => {
    setSaved(true);
    setEditMode(false);
    setTimeout(() => setSaved(false), 3000);
  };

  const toggleSport = (sport: string) => {
    setTurf((prev) => ({
      ...prev,
      sports: prev.sports.includes(sport)
        ? prev.sports.filter((s) => s !== sport)
        : [...prev.sports, sport],
    }));
  };

  const toggleAmenity = (label: string, icon: string) => {
    setTurf((prev) => {
      const exists = prev.amenities.find((a) => a.label === label);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a.label !== label)
          : [...prev.amenities, { icon, label }],
      };
    });
  };

  const removeImage = (index: number) => {
    setTurf((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-6 animate-fade-in-up">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-text-primary">My Turf</h1>
          <div className="text-sm text-text-secondary mt-1">Manage your turf details</div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="text-xs text-accent font-semibold bg-accent-subtle border border-border-accent px-3 py-1.5 rounded-full animate-scale-in">
              ✅ Saved!
            </span>
          )}
          <button
            onClick={() => (editMode ? handleSave() : setEditMode(true))}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200 ${editMode
                ? 'bg-accent text-black shadow-[0_4px_16px_rgba(0,230,118,0.3)] hover:bg-[#1aff88]'
                : 'bg-elevated border border-border text-text-secondary hover:border-accent hover:text-accent'
              }`}
          >
            {editMode ? '✓ Save Changes' : '✏️ Edit Turf'}
          </button>
          {editMode && (
            <button
              onClick={() => { setTurf(OWNER_TURF); setEditMode(false); }}
              className="px-3 py-2 rounded-xl text-sm font-semibold bg-elevated border border-border text-text-secondary hover:text-text-primary"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* ── Tab Switcher ── */}
      <div className="flex gap-1 bg-surface border border-border rounded-xl p-1 mb-5 animate-fade-in-up delay-1">
        {(['details', 'photos', 'amenities'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 px-3 rounded-lg text-sm font-bold capitalize transition-all duration-200 ${activeTab === tab ? 'bg-accent text-black' : 'bg-transparent text-text-secondary hover:text-text-primary'
              }`}
          >
            {tab === 'details' ? '📋 Details' : tab === 'photos' ? '📷 Photos' : '✨ Amenities'}
          </button>
        ))}
      </div>

      {/* ── Details Tab ── */}
      {activeTab === 'details' && (
        <div className="space-y-4 animate-fade-in">
          {/* Status */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-text-primary">Turf Status</div>
                <div className="text-xs text-text-secondary mt-0.5">Toggle to activate or deactivate your listing</div>
              </div>
              <button
                onClick={() => editMode && setTurf((p) => ({ ...p, isActive: !p.isActive }))}
                className={`relative w-12 h-6 rounded-full transition-all duration-300 ${turf.isActive ? 'bg-accent shadow-[0_0_12px_rgba(0,230,118,0.4)]' : 'bg-elevated border border-border'
                  } ${editMode ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
              >
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-300 ${turf.isActive ? 'left-6' : 'left-0.5'}`} />
              </button>
            </div>
          </div>

          {/* Basic Info */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">📌 Basic Information</div>
            {[
              { label: 'Turf Name', key: 'name', type: 'text' },
              { label: 'Address', key: 'address', type: 'text' },
              { label: 'City', key: 'city', type: 'text' },
              { label: 'Description', key: 'description', type: 'textarea' },
            ].map(({ label, key, type }) => (
              <div key={key}>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  {label}
                </label>
                {type === 'textarea' ? (
                  <textarea
                    rows={3}
                    disabled={!editMode}
                    value={(turf as unknown as Record<string, string>)[key]}
                    onChange={(e) => setTurf((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none resize-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                ) : (
                  <input
                    type="text"
                    disabled={!editMode}
                    value={(turf as unknown as Record<string, string>)[key]}
                    onChange={(e) => setTurf((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                )}
              </div>
            ))}
          </div>

          {/* Turf Specs */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">📐 Turf Specifications</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Format (Size)', key: 'size' },
                { label: 'Dimensions', key: 'dimensions' },
                { label: 'Capacity', key: 'capacity' },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    {label}
                  </label>
                  <input
                    type="text"
                    disabled={!editMode}
                    value={(turf as unknown as Record<string, string>)[key]}
                    onChange={(e) => setTurf((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                  />
                </div>
              ))}
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Surface Type
                </label>
                <select
                  disabled={!editMode}
                  value={turf.surface}
                  onChange={(e) => setTurf((p) => ({ ...p, surface: e.target.value as typeof turf.surface }))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                >
                  {SURFACE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Pricing & Hours */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-4">
            <div className="text-sm font-bold text-text-primary mb-2">💰 Pricing & Hours</div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Price / Hour (₹)
                </label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={turf.pricePerHour}
                  onChange={(e) => setTurf((p) => ({ ...p, pricePerHour: Number(e.target.value) }))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Opens (hr)
                </label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={turf.operatingHours.open}
                  onChange={(e) => setTurf((p) => ({ ...p, operatingHours: { ...p.operatingHours, open: e.target.value } }))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Closes (hr)
                </label>
                <input
                  type="number"
                  disabled={!editMode}
                  value={turf.operatingHours.close}
                  onChange={(e) => setTurf((p) => ({ ...p, operatingHours: { ...p.operatingHours, close: e.target.value } }))}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none transition-colors disabled:opacity-60 focus:border-accent"
                />
              </div>
            </div>
            {editMode && (
              <div className="text-xs text-text-secondary bg-elevated border border-border rounded-lg px-3 py-2">
                💡 Preview: {formatCurrency(turf.pricePerHour)} per hour · {turf.operatingHours.open}:00 AM – {turf.operatingHours.close}:00 PM
              </div>
            )}
          </div>

          {/* Sports */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="text-sm font-bold text-text-primary mb-3">⚽ Supported Sports</div>
            <div className="flex flex-wrap gap-2">
              {SPORT_OPTIONS.map((sport) => {
                const isSelected = turf.sports.includes(sport);
                return (
                  <button
                    key={sport}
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
          </div>
        </div>
      )}

      {/* ── Photos Tab ── */}
      {activeTab === 'photos' && (
        <div className="animate-fade-in space-y-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="text-sm font-bold text-text-primary mb-3">📷 Turf Photos</div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {turf.images.map((img, i) => (
                <div key={i} className="relative group rounded-xl overflow-hidden aspect-video bg-elevated">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt={`Turf photo ${i + 1}`} className="w-full h-full object-cover" />
                  {editMode && (
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={() => removeImage(i)}
                        className="w-8 h-8 rounded-full bg-danger text-white flex items-center justify-center text-sm hover:bg-red-600 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full">
                    {i === 0 ? 'Cover' : `Photo ${i + 1}`}
                  </div>
                </div>
              ))}
              {editMode && (
                <button className="aspect-video rounded-xl border-2 border-dashed border-border hover:border-accent transition-colors flex flex-col items-center justify-center gap-2 text-text-secondary hover:text-accent bg-elevated">
                  <span className="text-2xl">+</span>
                  <span className="text-xs font-semibold">Add Photo</span>
                </button>
              )}
            </div>
            {editMode && (
              <div className="mt-3 text-xs text-text-secondary bg-elevated border border-border rounded-lg px-3 py-2">
                💡 First photo will be the cover image. Recommended: 16:9 ratio, min 800px wide.
              </div>
            )}
          </div>

          {/* Photo URL input for demo */}
          {editMode && (
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="text-sm font-bold text-text-primary mb-3">🔗 Add Photo by URL</div>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://example.com/photo.jpg"
                  className="flex-1 bg-elevated border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary outline-none focus:border-accent transition-colors placeholder:text-text-secondary"
                />
                <button
                  onClick={() => { }}
                  className="px-4 py-2.5 rounded-lg bg-accent text-black text-sm font-bold hover:bg-[#1aff88] transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Amenities Tab ── */}
      {activeTab === 'amenities' && (
        <div className="animate-fade-in">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="text-sm font-bold text-text-primary mb-3">✨ Amenities</div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {AMENITY_OPTIONS.map(({ icon, label }) => {
                const isSelected = turf.amenities.some((a) => a.label === label);
                return (
                  <button
                    key={label}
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
            {!editMode && (
              <div className="mt-3 text-xs text-text-secondary">
                Click &quot;Edit Turf&quot; to modify amenities.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
