// ─── Utility Functions ────────────────────────────────────────────────────────
// These are shared helpers used across the owner portal.

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatHour(h: number): string {
  const period = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${period}`;
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getNext14Days() {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const dateStr = d.toISOString().split('T')[0];
    days.push({
      dateStr,
      label: d.getDate().toString(),
      dayLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase(),
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return days;
}
