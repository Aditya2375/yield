// Display formatting. Kept apart so the numbers stay consistent everywhere.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function pct(value, digits = 1) {
  return `${(Number(value) || 0).toFixed(digits)}%`;
}

export function marks(value, digits = 1) {
  const n = Number(value) || 0;
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(digits)}`;
}

export function hours(value) {
  const n = Number(value) || 0;
  if (Math.abs(n - Math.round(n)) < 0.01) return `${Math.round(n)}h`;
  return `${n.toFixed(1)}h`;
}

export function parseISODate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function shortDate(iso) {
  const d = parseISODate(iso);
  if (!d) return '';
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function longDate(iso) {
  const d = parseISODate(iso);
  if (!d) return '';
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function dayWord(iso) {
  const d = parseISODate(iso);
  if (!d) return '';
  return WEEKDAYS[d.getUTCDay()];
}

export function addDays(iso, days) {
  const d = parseISODate(iso);
  if (!d) return iso;
  return new Date(d.getTime() + days * 86400000).toISOString().slice(0, 10);
}

export function countdown(days) {
  if (days < 0) return 'past';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
