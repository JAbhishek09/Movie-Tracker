import { addTags, episodesLabel, groupDiary, isWatching, nextUp, seenCount, waitingFor, withEpisodes } from '@/features/library/episodes';
import { daysAgo, diaryHeading, isoDay, listOf, type Options, statsOf, watchTime } from '@/features/library/lists';
import type { DiaryRow, LibraryItem } from '@/features/library/types';

const item = (over: Partial<LibraryItem>): LibraryItem => ({
  id: 1, tmdbId: 1, type: 'movie', name: 'X', year: 2000, posterPath: null, genres: [], score: null, overview: '', releaseDate: null,
  minutes: null, inWatchlist: false, watchlistedAt: null, favorite: false, favoritedAt: null, timesWatched: 0, lastWatchedOn: null,
  watchedThisYear: 0, episodesSeen: {}, episodeMinutes: 0, lastEpisodeAt: null, seasons: [], verdict: null, stars: null, review: '', hasSpoiler: false, visibility: 'friends', note: null, noteAt: null, ...over,
});
const all: Options = { kind: 'all', sort: 'recent', search: '' };
const today = '2026-12-28';
const names = (items: LibraryItem[]) => items.map((i) => i.name);

const items = [
  item({ id: 1, name: 'Amélie', inWatchlist: true, watchlistedAt: '2026-12-01T00:00:00Z', year: 2001, score: 7.9 }),
  item({ id: 2, name: 'Dune 4', inWatchlist: true, watchlistedAt: '2026-12-20T00:00:00Z', year: 2028, releaseDate: '2028-01-01' }),
  item({ id: 3, name: 'Dark', type: 'tv', inWatchlist: true, watchlistedAt: '2026-12-10T00:00:00Z', year: 2017, score: 8.4 }),
  item({ id: 4, name: 'Dangal', timesWatched: 2, watchedThisYear: 1, lastWatchedOn: '2026-05-01', minutes: 161, verdict: 'must_watch', stars: 5, favorite: true }),
  item({ id: 5, name: 'Old one', timesWatched: 1, verdict: 'skip', stars: 2 }),
];

test('lists show the right titles, newest first', () => {
  expect(names(listOf(items, 'watchlist', all, today))).toEqual(['Dune 4', 'Dark', 'Amélie']);
  expect(names(listOf(items, 'watched', all, today))).toEqual(['Dangal', 'Old one']);
  expect(names(listOf(items, 'favorites', all, today))).toEqual(['Dangal']);
});

test('filters, search and sort', () => {
  expect(names(listOf(items, 'watchlist', { ...all, kind: 'tv' }, today))).toEqual(['Dark']);
  expect(names(listOf(items, 'watchlist', { ...all, kind: 'upcoming' }, today))).toEqual(['Dune 4']);
  expect(names(listOf(items, 'watchlist', { ...all, search: ' amelie ' }, today))).toEqual(['Amélie']);
  expect(names(listOf(items, 'watchlist', { ...all, sort: 'score' }, today))).toEqual(['Dark', 'Amélie', 'Dune 4']);
  expect(names(listOf(items, 'watched', { ...all, verdict: 'skip' }, today))).toEqual(['Old one']);
});

test('totals count rewatches and skip unknown lengths', () => {
  expect(statsOf(items)).toEqual({
    watchlist: 3, watched: 2, favorites: 1, minutes: 322, thisYear: 1, averageStars: 3.5,
    verdicts: { must_watch: 1, worth_it: 0, one_time: 0, skip: 1 },
  });
  expect(statsOf([]).averageStars).toBeNull();
  expect([watchTime(45), watchTime(322), watchTime(90000)]).toEqual(['45m', '5h', '1,500h']);
});

test('diary headings across a year change', () => {
  const now = new Date(2027, 0, 2, 9);
  expect(isoDay(now)).toBe('2027-01-02');
  expect(daysAgo(3, now)).toBe('2026-12-30');
  expect(['2027-01-02', '2027-01-01', '2026-12-28', '2026-12-26', '2025-03-05'].map((d) => diaryHeading(d, now)))
    .toEqual(['Today', 'Yesterday', 'This week', 'December 2026', 'March 2025']);
});

test('episode progress finds what comes next', () => {
  const seasons = [{ number: 1, name: 'Season 1', episodeCount: 3 }, { number: 2, name: 'Season 2', episodeCount: 2 }];
  expect(nextUp(seasons, {})).toEqual({ season: 1, episode: 1 });
  expect(nextUp(seasons, { 1: [1, 2] })).toEqual({ season: 1, episode: 3 });
  expect(nextUp(seasons, { 1: [1, 2, 3] })).toEqual({ season: 2, episode: 1 });
  expect(nextUp(seasons, { 1: [3], 2: [1] })).toEqual({ season: 2, episode: 2 });
  expect(nextUp(seasons, { 1: [3], 2: [1, 2] })).toEqual({ season: 1, episode: null });
  expect(nextUp(seasons, { 1: [1, 2, 3], 2: [1, 2] })).toBeNull();
  // Season 2 of this show continues counting from season 1.
  expect(nextUp(seasons, { 1: [1, 2, 3], 2: [4] })).toEqual({ season: 2, episode: 5 });
  expect(nextUp([], {})).toBeNull();
});

test('ticking and unticking episodes', () => {
  const seen = withEpisodes({ 1: [3] }, [{ season: 1, episode: 1 }, { season: 2, episode: 1 }, { season: 1, episode: 3 }], true);
  expect(seen).toEqual({ 1: [1, 3], 2: [1] });
  expect(seenCount(seen)).toBe(3);
  expect(withEpisodes(seen, [{ season: 2, episode: 1 }], false)).toEqual({ 1: [1, 3] });
  expect(isWatching(item({ episodesSeen: seen }))).toBe(true);
  expect(isWatching(item({ episodesSeen: seen, timesWatched: 1 }))).toBe(false);
});

test('watch time never counts a show twice', () => {
  const show = { type: 'tv' as const, minutes: 100, episodeMinutes: 90 };
  expect(statsOf([item(show)]).minutes).toBe(90);
  expect(statsOf([item({ ...show, timesWatched: 1 })]).minutes).toBe(100);
});

test('the diary joins a day of one show into one entry', () => {
  const row = (id: number, titleId: number, watchedOn: string, episode: number | null, tags: string[] = []): DiaryRow => ({
    id, watchedOn, place: null, season: episode === null ? null : 1, episode, tags, title: item({ id: titleId }),
  });
  const entries = groupDiary([row(9, 1, '2026-12-28', 5), row(8, 2, '2026-12-28', null), row(7, 1, '2026-12-28', 3, ['a']), row(6, 1, '2026-12-28', 2), row(5, 1, '2026-12-27', 1), row(7, 1, '2026-12-28', 3)]);
  expect(entries.map((e) => e.ids)).toEqual([[9, 7, 6], [8], [5]]);
  expect(entries[0]?.tags).toEqual(['a']);
  expect(episodesLabel(entries[0]?.episodes ?? [])).toBe('S1 E2–E3, E5');
});

test('tags are split, trimmed and never repeated', () => {
  expect(addTags(['Family'], ' family, Festival ,, ')).toEqual(['Family', 'Festival']);
  expect(addTags([], Array.from({ length: 12 }, (_, n) => `t${n}`).join(','))).toHaveLength(10);
});

test('an episode that has not aired is something to wait for, not to watch', () => {
  const upcoming = { season: 2, number: 3, airDate: '2027-01-05' };
  expect(waitingFor({ season: 2, episode: 3 }, upcoming, today)).toBe(upcoming);
  expect(waitingFor({ season: 2, episode: 2 }, upcoming, today)).toBeNull();
  expect(waitingFor({ season: 2, episode: 3 }, upcoming, '2027-01-05')).toBeNull();
  expect(waitingFor({ season: 2, episode: 3 }, null, today)).toBeNull();
});
