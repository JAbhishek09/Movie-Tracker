import type { Person } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';

export type PlanOption = {
  id: number; cinema: string; startsAt: string; price: number | null; link: string | null; note: string; pricedAt: string;
  addedBy: Person | null; mine: boolean; voters: Person[];
};
export type Plan = {
  id: number; title: Summary; status: 'open' | 'chosen' | 'booked' | 'cancelled'; optionId: number | null; over: boolean; createdAt: string;
  madeBy: Person | null; bookedBy: Person | null; canLead: boolean; options: PlanOption[]; answers: { person: Person; going: boolean }[];
};
export type ShowInput = { cinema: string; startsAt: string; price: number | null; link: string; note: string };

// Cinemas in India all keep one clock, so shows are read and written in Indian time
// whatever the phone is set to.
const INDIA = 330 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');
const inIndia = (at: number) => new Date(at + INDIA);
export const indianDay = (at: number) => inIndia(at).toISOString().slice(0, 10);

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayLabel(day: string, now = Date.now()) {
  if (day === indianDay(now)) return 'Today';
  if (day === indianDay(now + DAY)) return 'Tomorrow';
  const date = new Date(`${day}T00:00:00Z`);
  return `${weekdays[date.getUTCDay()]} ${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}
/** Three weeks to choose from, which is further ahead than cinemas sell. */
export const nextDays = (now = Date.now()) => Array.from({ length: 21 }, (_, i) => indianDay(now + i * DAY));

export function showTime(iso: string) {
  const at = inIndia(Date.parse(iso));
  const hour = at.getUTCHours();
  return `${hour % 12 || 12}:${pad(at.getUTCMinutes())} ${hour < 12 ? 'am' : 'pm'}`;
}
export const showWhen = (iso: string, now = Date.now()) => `${dayLabel(indianDay(Date.parse(iso)), now)}, ${showTime(iso)}`;

/** Reads "7:30 pm", "7.30pm", "7pm" and "19:30". A bare "7:30" could be either, so it is refused. */
export function readTime(text: string): string | null {
  const match = text.trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?(?:m\.?)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (match[3] === 'p' ? 12 : 0);
  } else if (!match[2] || (hour >= 1 && hour < 13)) return null;
  return hour > 23 || minute > 59 ? null : `${pad(hour)}:${pad(minute)}`;
}
export const toShow = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`).toISOString();

export const rupees = (price: number | null) => (price === null ? 'Price not known' : price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`);
export function readPrice(text: string): number | null | undefined {
  const tidy = text.replace(/[₹,\s]/g, '');
  if (tidy === '') return null;
  const value = Number(tidy);
  return /^\d+(\.\d{1,2})?$/.test(tidy) && value <= 20000 ? Math.round(value) : undefined;
}

const sites = /^https:\/\/([a-z0-9-]+\.)*(bookmyshow\.com|district\.in|pvrcinemas\.com|pvrinox\.com|inoxmovies\.com|cinepolisindia\.com)([/?#][^\s<>"]*)?$/i;
/** Apps often share a whole sentence with the link inside it. */
export const findLink = (text: string) => text.match(/https:\/\/[^\s<>"]+/)?.[0] ?? text.trim();
export const isBookingLink = (link: string) => link === '' || sites.test(link);

export type SortBy = 'price' | 'time';
/** Cheapest first, with unknown prices last, or in the order the shows start. */
export function sortOptions(options: PlanOption[], by: SortBy) {
  const time = (a: PlanOption, b: PlanOption) => Date.parse(a.startsAt) - Date.parse(b.startsAt);
  return [...options].sort((a, b) => (by === 'price' ? (a.price ?? Infinity) - (b.price ?? Infinity) || time(a, b) : time(a, b)));
}
/** Nothing to praise when only one price is known. */
export function lowestPrice(options: PlanOption[]) {
  const prices = options.flatMap((o) => (o.price === null ? [] : [o.price]));
  return prices.length > 1 && new Set(prices).size > 1 ? Math.min(...prices) : null;
}
export const chosenOption = (plan: Plan) => plan.options.find((o) => o.id === plan.optionId) ?? null;
/** The show that is chosen, or the earliest one suggested. */
export const planTime = (plan: Plan) => chosenOption(plan)?.startsAt ?? sortOptions(plan.options, 'time')[0]?.startsAt ?? plan.createdAt;
export const planStatus = (plan: Plan) =>
  plan.status === 'cancelled' ? 'Cancelled' : plan.over ? 'Finished' : { open: 'Choosing a show', chosen: 'Show chosen', booked: 'Booked' }[plan.status];
