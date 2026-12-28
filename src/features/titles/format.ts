import type { Details } from './api';

export function runtime(minutes: number | null) {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours}h` : '', rest ? `${rest}m` : ''].filter(Boolean).join(' ');
}

export function money(amount: number | null) {
  if (!amount) return null;
  if (amount >= 1e9) return `$${(amount / 1e9).toFixed(2).replace(/\.?0+$/, '')}B`;
  if (amount >= 1e6) return `$${Math.round(amount / 1e6)}M`;
  return `$${amount.toLocaleString('en-US')}`;
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function longDate(iso: string | null) {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${Number(match[3])} ${months[Number(match[2]) - 1]} ${match[1]}` : null;
}

export function years(title: Pick<Details, 'type' | 'year' | 'endYear'>) {
  if (!title.year) return null;
  if (title.type === 'movie' || title.endYear === title.year) return String(title.year);
  return `${title.year}–${title.endYear ?? ''}`;
}

/** "Just now", "5m ago", "3h ago", "2d ago", then the date. */
export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / 60 / 24)}d ago`;
  return `on ${longDate(iso)}`;
}

export const joinFacts = (facts: (string | number | null | undefined)[]) => facts.filter(Boolean).join(' • ');
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const greeting = (hour: number) =>
  hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
