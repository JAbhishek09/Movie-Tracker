import type { LibraryItem } from '@/features/library/types';
import { bestMatch, blend, byKind, dealCards, leadsOf, pickSeeds, reasonOf, rowsOf, withMore } from '@/features/suggestions/pick';
import type { Maker, Suggestion } from '@/features/titles/api';

const item = (id: number, over: Partial<LibraryItem> = {}) => ({
  id, tmdbId: id, type: 'movie', name: `M${id}`, inWatchlist: false, favorite: false, favoritedAt: null, timesWatched: 0, lastWatchedOn: null,
  episodesSeen: {}, lastEpisodeAt: null, verdict: null, ...over,
}) as LibraryItem;
const nolan: Maker = { id: 1, name: 'Nolan', role: 'director' };
const leo: Maker = { id: 2, name: 'Leo', role: 'actor' };
const ids = (items: { id: number }[]) => items.map((i) => i.id);

test('taste comes from loved titles first, never from ones marked Skip or One Time', () => {
  const items = [
    item(1, { verdict: 'worth_it', lastWatchedOn: '2026-12-20' }), item(2, { favorite: true, favoritedAt: '2026-01-01T00:00:00Z' }), item(3, { verdict: 'must_watch', lastWatchedOn: '2026-12-01' }),
    item(4, { verdict: 'skip', favorite: true }), item(5, { verdict: 'one_time' }), item(6, { inWatchlist: true }), item(7, { timesWatched: 1 }),
  ];
  expect(ids(pickSeeds(items, '2026-12-30'))).toEqual([3, 2, 1]);
  expect(ids(items)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(pickSeeds([], '2026-12-30')).toEqual([]);
});

test('the two titles in front change each day, and nobody is lost', () => {
  const items = Array.from({ length: 20 }, (_, i) => item(i + 1, { verdict: 'must_watch', lastWatchedOn: `2026-11-${String(i + 10)}` }));
  const days = ['2026-12-30', '2026-12-31', '2027-01-01'].map((day) => ids(pickSeeds(items, day)));
  expect(new Set(days.map((d) => d.slice(0, 2).join())).size).toBe(3);
  for (const day of days) expect(new Set(day).size).toBe(12);
  expect(ids(pickSeeds(items, '2026-12-30'))).toEqual(days[0]);
});

test('Home leaves out what is saved or seen, and shows nothing twice', () => {
  const s = (id: number, makers: Maker[] = []) => ({ ...item(id), makers }) as unknown as Suggestion;
  const items = [item(1, { favorite: true }), item(2, { verdict: 'worth_it' }), item(10, { timesWatched: 1 }), item(11, { verdict: 'skip' }), item(12, { inWatchlist: true }), item(13, { episodesSeen: { 1: [1] } })];
  const rows = rowsOf({
    because: [{ type: 'movie', tmdbId: 1, titles: [10, 11, 12, 13, 20, 21].map((id) => s(id)) }, { type: 'movie', tmdbId: 2, titles: [20, 22].map((id) => s(id)) }, { type: 'movie', tmdbId: 99, titles: [s(30), s(31)] }],
    people: [nolan], more: [21, 23, 24].map((id) => s(id)),
  }, items);
  expect(rows.map((r) => [r.heading, ids(r.titles)])).toEqual([['Because you loved M1', [20, 21]], ['More from people you like', [23, 24]]]);
});

test('reasons and leads name the right people', () => {
  expect([[nolan, leo], [nolan], [leo], []].map(reasonOf)).toEqual(['Nolan and Leo', 'By Nolan', 'With Leo', 'Similar title']);
  const actorDirector: Maker = { id: 1, name: 'Nolan', role: 'actor' };
  expect(leadsOf([nolan, actorDirector, leo])).toEqual([nolan, leo]);
  expect(leadsOf(undefined)).toEqual([]);
});

test('search finds the title someone means', () => {
  const list = (...names: string[]) => names.map((name, id) => ({ id, name }) as unknown as Suggestion);
  const found = (query: string, ...names: string[]) => bestMatch(query, list(...names))?.name;
  expect(found('king', 'Tulsa King', 'King', 'Frisco King', 'KING')).toBe('King');
  expect(found('Avengers ', 'Avengers: Doomsday', 'The Avengers')).toBe('The Avengers');
  expect(found('amelie', 'Amélie')).toBe('Amélie');
  expect(found('spiderman', 'Spider-Man')).toBeUndefined();
  expect(found('spider man', 'Spider-Man')).toBe('Spider-Man');
  expect(found('किंग', 'राजा', 'किंग')).toBe('किंग');
  expect(found('incep', 'Inception', 'Other')).toBe('Inception');
  expect(found('in', 'Inception')).toBeUndefined();
  expect(found('shah rukh khan', 'Living with a Star')).toBeUndefined();
  expect(found('the', 'The Boys')).toBeUndefined();
  expect(found('!!', 'X')).toBeUndefined();
});

test('best matches mix star, director and similar, with shared ones first, and kinds stay apart', () => {
  const s = (id: number, type = 'movie') => ({ id, type }) as unknown as Suggestion;
  const best = blend([{ maker: nolan, titles: [s(1), s(2)] }, { maker: leo, titles: [s(3), s(2), s(4, 'tv')] }], [s(5), s(1), s(6, 'tv')]);
  expect(ids(best)).toEqual([2, 3, 1, 5, 4, 6]);
  expect(best.map((t) => reasonOf(t.makers))).toEqual(['Nolan and Leo', 'With Leo', 'By Nolan', 'Similar title', 'With Leo', 'Similar title']);
  expect(byKind(best, 'tv').map((g) => [g.type, ids(g.titles)])).toEqual([['tv', [4, 6]], ['movie', [2, 3, 1, 5]]]);
  expect(blend([], [])).toEqual([]);
});

test('the deck on Home takes turns, and skips what is saved, repeated or has no poster', () => {
  const s = (id: number, makers: Maker[] = [], posterPath: string | null = '/p.jpg') => ({ id, name: `M${id}`, posterPath, makers }) as unknown as Suggestion;
  const rows = [{ key: 'movie-1', heading: 'Because you loved M1', titles: [s(1, [nolan]), s(2), s(9, [], null)] }, { key: 'people', heading: 'x', titles: [s(3, [leo]), s(1)] }];
  const cards = dealCards([{ title: s(4), reason: 'Bilal says watch it' }], rows, [s(5), s(6), s(4)], new Set([6]));
  expect(cards.map((c) => [c.title.id, c.reason])).toEqual([[1, 'By Nolan'], [3, 'With Leo'], [4, 'Bilal says watch it'], [2, 'Because you loved M1'], [5, 'Trending this week']]);
  expect(dealCards([], [], [], new Set())).toEqual([]);
});

test('extra rows fill in web series, without repeats or anything already saved', () => {
  const s = (id: number) => ({ id, name: `M${id}`, type: 'tv' }) as unknown as Suggestion;
  const own = [{ key: 'a', heading: 'A', titles: [s(1), s(2)] }];
  const rows = withMore(own, [
    { key: 'like', heading: 'Web series like X', note: 'Similar story', titles: [2, 3, 4, 9].map(s) }, { key: 'one', heading: 'Lonely', note: '', titles: [s(5)] },
    { key: 'popular', heading: 'Popular web series', note: 'Popular now', titles: [3, 6, 7].map(s) },
  ], [item(9, { inWatchlist: true })]);
  expect(rows.map((r) => [r.heading, ids(r.titles)])).toEqual([['A', [1, 2]], ['Web series like X', [3, 4]], ['Popular web series', [6, 7]]]);
});
