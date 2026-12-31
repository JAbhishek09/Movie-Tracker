import type { LibraryItem } from '@/features/library/types';
import type { ForYou, Maker, MakerRow, Suggestion, Summary, TitleType } from '@/features/titles/api';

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

/** Movies and shows apart, the kind being looked at first. */
export function byKind<T extends Summary>(titles: T[], first: TitleType, most = SHOWN): { type: TitleType; titles: T[] }[] {
  return [first, first === 'movie' ? 'tv' as const : 'movie' as const]
    .map((type) => ({ type, titles: titles.filter((t) => t.type === type).slice(0, most) })).filter((group) => group.titles.length > 0);
}
export const kindLabel = { movie: 'Movies', tv: 'Web series and shows' };

/** The best of everything: what shares two people first, then the star, the director and similar titles in turn. */
export function blend(rows: MakerRow[], similar: Summary[]): Suggestion[] {
  const makers = new Map<number, Maker[]>();
  for (const row of rows) for (const t of row.titles) makers.set(t.id, [...(makers.get(t.id) ?? []), row.maker]);
  const starsFirst = [...rows].sort((a, b) => Number(isMaker(a.maker)) - Number(isMaker(b.maker)));
  const [star, ...others] = starsFirst.filter((r) => !isMaker(r.maker));
  const lines = [star?.titles ?? [], ...starsFirst.filter((r) => isMaker(r.maker)).map((r) => r.titles), similar, ...others.map((r) => r.titles)];
  const longest = Math.max(0, ...lines.map((l) => l.length));
  const turns = Array.from({ length: longest }, (_, i) => lines.flatMap((l) => l[i] ?? [])).flat();
  const unique = [...new Map(turns.map((t) => [t.id, { ...t, makers: makers.get(t.id) ?? [] }])).values()];
  return [...unique.filter((t) => t.makers.length > 1), ...unique.filter((t) => t.makers.length <= 1)];
}

export type Row = { key: string; heading: string; titles: Suggestion[]; /** Said under every card, in place of who made it. */ note?: string };
/** Rows for Home, without anything already saved or seen, and with no title twice. */
export function rowsOf(answer: ForYou, items: LibraryItem[], kind: 'all' | TitleType = 'all'): Row[] {
  const used = new Set(items.filter((item) => isDone(item) || item.inWatchlist || item.favorite).map((item) => item.id));
  const take = (titles: Suggestion[]) => {
    const fresh = titles.filter((t) => !used.has(t.id) && (kind === 'all' || t.type === kind)).slice(0, SHOWN);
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

/** Ignores case, accents, punctuation and a leading "The", so "avengers" is "The Avengers". */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/^the (?=.)/, '');
/**
 * The title someone most likely means. The exact name wins, even below others: "king" finds King before Tulsa King.
 * Then a top result that starts the same way. Otherwise nothing, because a wrong guess only gets in the way.
 */
export function bestMatch(query: string, titles: Summary[]): Summary | undefined {
  const wanted = plain(query);
  if (wanted === '') return undefined;
  const top = titles[0];
  return titles.find((t) => plain(t.name) === wanted) ?? (top && wanted.length > 2 && plain(top.name).startsWith(wanted) ? top : undefined);
}

export type Card = { title: Summary; reason: string };
const MOST = 9;

/** A few titles to go through one by one: from friends and from taste in turn, then what is popular. */
export function dealCards(sent: Card[], rows: Row[], trending: Summary[], skip: Set<number>): Card[] {
  const taste = rows.map((row) => row.titles.map((t): Card => {
    const because = row.key === 'people' ? reasonOf(t.makers) : t.makers.length > 0 ? reasonOf(t.makers) : row.heading;
    return { title: t, reason: because };
  }));
  const piles = [...taste, sent];
  const turns = Array.from({ length: MOST }, (_, i) => piles.flatMap((pile) => pile[i] ?? [])).flat();
  const all = [...turns, ...trending.map((title) => ({ title, reason: 'Trending this week' }))];
  const seen = new Set(skip);
  return all.filter(({ title }) => title.posterPath && !seen.has(title.id) && Boolean(seen.add(title.id))).slice(0, MOST);
}

/** Adds rows below the personal ones, without anything saved, seen or already shown. */
export function withMore(rows: Row[], extra: { key: string; heading: string; note: string; titles: Summary[] }[], items: LibraryItem[]): Row[] {
  const used = new Set([...items.filter((item) => isDone(item) || item.inWatchlist || item.favorite), ...rows.flatMap((row) => row.titles)].map((t) => t.id));
  const added = extra.map((row): Row => {
    const titles = row.titles.filter((t) => !used.has(t.id)).slice(0, SHOWN);
    titles.forEach((t) => used.add(t.id));
    return { ...row, titles: titles.map((t) => ({ ...t, makers: [] })) };
  });
  return [...rows, ...added.filter((row) => row.titles.length > 1)];
}
