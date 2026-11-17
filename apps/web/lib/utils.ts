export const DEFAULT_TURF_IMAGE =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0d1117"/>
          <stop offset="50%" stop-color="#161b22"/>
          <stop offset="100%" stop-color="#21262d"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#g)"/>
      <circle cx="400" cy="225" r="100" fill="none" stroke="#00E676" stroke-width="3" stroke-dasharray="6,6" stroke-opacity="0.3"/>
      <line x1="400" y1="0" x2="400" y2="450" stroke="#00E676" stroke-width="2" stroke-opacity="0.2"/>
      <text x="400" y="215" font-family="sans-serif" font-size="52" fill="#00E676" text-anchor="middle">🏟️</text>
      <text x="400" y="260" font-family="sans-serif" font-size="20" fill="#F0F6FC" text-anchor="middle" font-weight="bold" letter-spacing="1">TURF SPORTS ARENA</text>
      <text x="400" y="285" font-family="sans-serif" font-size="13" fill="#8B949E" text-anchor="middle">Premium Ground</text>
    </svg>
  `);

export function formatHour(hour: number): string {
  if (hour === 0) return '12:00 AM';
  if (hour === 12) return '12:00 PM';
  return hour < 12 ? `${hour}:00 AM` : `${hour - 12}:00 PM`;
}

export function formatHourRange(hour: number): string {
  return `${formatHour(hour)} – ${formatHour(hour + 1)}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getNext14Days(): { dateStr: string; label: string; dayLabel: string; isToday: boolean; isTomorrow: boolean }[] {
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().split('T')[0];
    const dayLabel = d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
    const label = d.getDate().toString();
    days.push({
      dateStr,
      label,
      dayLabel,
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return days;
}

export function getTodayStr(): string {
  return new Date().toISOString().split('T')[0];
}

export function starRating(rating: number): string {
  return '★'.repeat(Math.floor(rating)) + (rating % 1 >= 0.5 ? '½' : '');
}

export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}
