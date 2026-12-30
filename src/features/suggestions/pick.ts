import type { LibraryItem } from '@/features/library/types';
import type { ForYou, Maker, Suggestion } from '@/features/titles/api';

export type Seed = { type: 'movie' | 'tv'; tmdbId: number; loved: boolean };
export const MAX_SEEDS = 12;
const SHOWN = 12;

const loved = (item: LibraryItem) => item.favorite || item.verdict === 'must_watch';
/** Seen, being watched, or already judged. Nothing here is worth suggesting again. */
export const isDone = (item: LibraryItem) => item.timesWatched > 0 || item.verdict !== null || Object.keys(item.episodesSeen).length > 0;
const when = (item: LibraryItem) => (item.lastWatchedOn ?? item.lastEpisodeAt ?? item.favoritedAt ?? '').slice(0, 10);

/**
 * The titles that say most about someone's taste: what they love first, then what they liked, newest first.
 * The first two get a row of their own, and change each day so Home does not go stale.
 */
export function pickSeeds(items: LibraryItem[], day: string): LibraryItem[] {
  const liked = items.filter((item) => item.verdict !== 'skip' && item.verdict !== 'one_time' && (loved(item) || item.verdict === 'worth_it'));
  const score = (item: LibraryItem) => (item.favorite ? 2 : 0) + (item.verdict === 'must_watch' ? 2 : item.verdict === 'worth_it' ? 1 : 0);
  const best = liked.sort((a, b) => Number(loved(b)) - Number(loved(a)) || when(b).localeCompare(when(a)) || score(b) - score(a) || a.id - b.id).slice(0, MAX_SEEDS);
  // Take turns only among loved titles, unless there are none.
  const stage = best.filter(loved).length || best.length;
  if (stage < 3) return best;
  const turn = Math.floor(Date.parse(day) / 86_400_000) * 2 % stage;
  const lit = [best[turn], best[(turn + 1) % stage]].flatMap((item) => item ?? []);
  return [...lit, ...best.filter((item) => !lit.includes(item))];
}

const isMaker = (maker: Maker) => maker.role !== 'actor';
/** The words under a card. */
export function reasonOf(makers: Maker[]): string {
  const made = makers.find(isMaker);
  const acts = makers.find((m) => !isMaker(m) && m.id !== made?.id);
  if (made && acts) return `${made.name} and ${acts.name}`;
  return made ? `By ${made.name}` : acts ? `With ${acts.name}` : 'Similar title';
}

export type Row = { key: string; heading: string; titles: Suggestion[] };
/** Rows for Home, without anything already saved or seen, and with no title twice. */
export function rowsOf(answer: ForYou, items: LibraryItem[]): Row[] {
  const used = new Set(items.filter((item) => isDone(item) || item.inWatchlist || item.favorite).map((item) => item.id));
  const take = (titles: Suggestion[]) => {
    const fresh = titles.filter((t) => !used.has(t.id)).slice(0, SHOWN);
    fresh.forEach((t) => used.add(t.id));
    return fresh;
  };
  const because = answer.because.flatMap(({ type, tmdbId, titles }): Row[] => {
    const seed = items.find((item) => item.type === type && item.tmdbId === tmdbId);
    return seed ? [{ key: `${type}-${tmdbId}`, heading: `Because you ${loved(seed) ? 'loved' : 'liked'} ${seed.name}`, titles: take(titles) }] : [];
  });
  return [...because, { key: 'people', heading: 'More from people you like', titles: take(answer.more) }].filter((row) => row.titles.length > 1);
}

/** The director, or whoever created the show, and the two leads. */
export function leadsOf(makers: Maker[] | undefined): Maker[] {
  const made = makers?.find(isMaker);
  const acts = (makers ?? []).filter((m) => !isMaker(m) && m.id !== made?.id).slice(0, 2);
  return made ? [made, ...acts] : acts;
}
export const rowHeading = (maker: Maker) => (isMaker(maker) ? `More from ${maker.name}` : `More with ${maker.name}`);
