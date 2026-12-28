import type { LibraryItem, Verdict } from './types';

export type Sort = 'recent' | 'name' | 'year' | 'score';
export type Kind = 'all' | 'movie' | 'tv' | 'upcoming';
export type ListName = 'watchlist' | 'watched' | 'favorites';
export type Options = { kind: Kind; sort: Sort; search: string; verdict?: Verdict };

export const isIn: Record<ListName, (item: LibraryItem) => boolean> = {
  watchlist: (item) => item.inWatchlist,
  watched: (item) => item.timesWatched > 0,
  favorites: (item) => item.favorite,
};
const addedAt: Record<ListName, (item: LibraryItem) => string> = {
  watchlist: (item) => item.watchlistedAt ?? '',
  watched: (item) => item.lastWatchedOn ?? '',
  favorites: (item) => item.favoritedAt ?? '',
};

/** Ignores case and accents, so "Amelie" finds "Amélie". */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isUpcoming = (item: { releaseDate: string | null }, today: string) =>
  item.releaseDate !== null && item.releaseDate > today;

export function listOf(items: LibraryItem[], list: ListName, options: Options, today: string): LibraryItem[] {
  const search = plain(options.search.trim());
  const byName = (a: LibraryItem, b: LibraryItem) => a.name.localeCompare(b.name);
  const sorts: Record<Sort, (a: LibraryItem, b: LibraryItem) => number> = {
    recent: (a, b) => addedAt[list](b).localeCompare(addedAt[list](a)) || byName(a, b),
    name: byName,
    year: (a, b) => (b.year ?? 0) - (a.year ?? 0) || byName(a, b),
    score: (a, b) => (b.score ?? 0) - (a.score ?? 0) || byName(a, b),
  };
  return items
    .filter((item) => isIn[list](item)
      && (options.kind === 'all' || (options.kind === 'upcoming' ? isUpcoming(item, today) : item.type === options.kind))
      && (!options.verdict || item.verdict === options.verdict)
      && plain(item.name).includes(search))
    .sort(sorts[options.sort]);
}

export function statsOf(items: LibraryItem[]) {
  const watched = items.filter(isIn.watched);
  const starred = items.filter((item) => item.stars !== null);
  return {
    watchlist: items.filter(isIn.watchlist).length,
    watched: watched.length,
    favorites: items.filter(isIn.favorites).length,
    /** Rewatches count. Titles with no known length are left out. A show counts once, as a whole or by its episodes. */
    minutes: items.reduce((sum, item) => sum + Math.max((item.minutes ?? 0) * item.timesWatched, item.episodeMinutes), 0),
    thisYear: watched.reduce((sum, item) => sum + item.watchedThisYear, 0),
    averageStars: starred.length ? starred.reduce((sum, item) => sum + (item.stars ?? 0), 0) / starred.length : null,
    verdicts: Object.fromEntries((['must_watch', 'worth_it', 'one_time', 'skip'] as const).map(
      (verdict) => [verdict, items.filter((item) => item.verdict === verdict).length],
    )) as Record<Verdict, number>,
  };
}

export const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function daysAgo(days: number, from = new Date()) {
  return isoDay(new Date(from.getFullYear(), from.getMonth(), from.getDate() - days));
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The heading a diary entry sits under. */
export function diaryHeading(day: string, now = new Date()) {
  if (day >= daysAgo(0, now)) return 'Today';
  if (day === daysAgo(1, now)) return 'Yesterday';
  if (day > daysAgo(7, now)) return 'This week';
  return `${months[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
}

export const watchTime = (minutes: number) => (minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 60).toLocaleString('en-US')}h`);
