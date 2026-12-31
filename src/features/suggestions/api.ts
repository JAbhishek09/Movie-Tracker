import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { today, useLibrary } from '@/features/library/api';
import { useMyServices } from '@/features/services/api';
import { type ForYou, type MakerRow, type Page, type Summary, type TitleType, tmdb, useTitle } from '@/features/titles/api';

import { blend, isDone, leadsOf, pickSeeds, rowsOf, withMore } from './pick';

const HOUR = 60 * 60 * 1000;

export function useForYou(kind: 'all' | TitleType) {
  const userId = useSession().session?.user.id;
  const items = useLibrary().data;
  const seeds = pickSeeds(items ?? [], today()).map(({ type, tmdbId, favorite, verdict }) => ({ type, tmdbId, loved: favorite || verdict === 'must_watch' }));
  const query = useQuery({
    queryKey: ['for-you', userId, seeds],
    enabled: Boolean(userId) && seeds.length > 0,
    staleTime: 12 * HOUR,
    // Rating one more title must not empty the page while new suggestions load.
    placeholderData: (previous, last) => (last?.queryKey[1] === userId ? keepPreviousData(previous) : undefined),
    queryFn: () => tmdb<ForYou>({ action: 'for_you', seeds, spotlight: 2 }),
  });
  // Suggestions follow the kind of titles someone likes, so a movie fan would never see a web series. These rows fill that in.
  const liked = pickSeeds(items ?? [], today());
  const movie = liked.find((item) => item.type === 'movie');
  const show = liked.find((item) => item.type === 'tv');
  const country = useMyServices().data?.country;
  const shows = useQuery({ ...acrossFrom(movie), enabled: Boolean(movie) && kind !== 'movie' });
  const movies = useQuery({ ...acrossFrom(show), enabled: Boolean(show) && kind !== 'tv' });
  const popularShows = useQuery({ ...popular('series', country), enabled: Boolean(country) && kind !== 'movie' });
  const popularMovies = useQuery({ ...popular('long', country), enabled: Boolean(country) && kind === 'movie' });
  const extra = [
    { key: 'shows-like', heading: `Web series like ${movie?.name}`, note: 'Similar story', titles: kind === 'movie' ? [] : shows.data ?? [] },
    { key: 'movies-like', heading: `Movies like ${show?.name}`, note: 'Similar story', titles: kind === 'tv' ? [] : movies.data ?? [] },
    { key: 'popular-shows', heading: 'Popular web series', note: 'Popular now', titles: kind === 'movie' ? [] : popularShows.data?.items ?? [] },
    { key: 'popular-movies', heading: 'Popular movies', note: 'Popular now', titles: kind === 'movie' ? popularMovies.data?.items ?? [] : [] },
  ];
  const own = query.data && items ? rowsOf(query.data, items, kind) : [];
  return { rows: withMore(own, extra, items ?? []), loading: query.isLoading, filling: shows.isLoading || movies.isLoading || popularShows.isLoading || popularMovies.isLoading };
}

const acrossFrom = (title: Pick<Summary, 'type' | 'tmdbId'> | undefined) => ({
  queryKey: ['across', title?.type, title?.tmdbId], staleTime: 12 * HOUR,
  queryFn: () => tmdb<Summary[]>({ action: 'across', type: title?.type, tmdbId: title?.tmdbId }),
});
const popular = (time: 'series' | 'long', country: string | undefined) => ({
  queryKey: ['popular', time, country], staleTime: 12 * HOUR,
  queryFn: () => tmdb<Page<Summary>>({ action: 'mood', mood: 'anything', time, company: 'friends', country, services: [] }),
});

/** What else to watch after one title, without anything already seen. */
export function useMoreLike(title: Pick<Summary, 'type' | 'tmdbId'>) {
  const { type, tmdbId } = title;
  const details = useTitle(type, tmdbId);
  const leads = leadsOf(details.data?.makers);
  const items = useLibrary().data;
  const people = useQuery({
    queryKey: ['more-from', type, tmdbId],
    enabled: leads.length > 0,
    staleTime: 12 * HOUR,
    queryFn: () => tmdb<MakerRow[]>({ action: 'more_from', type, tmdbId, makers: leads }),
  });
  const across = useQuery({ ...acrossFrom(title), enabled: details.isSuccess });
  const done = new Set((items ?? []).filter(isDone).map((item) => item.id));
  const fresh = (titles: Summary[] = []) => titles.filter((t) => !done.has(t.id) && !(t.type === type && t.tmdbId === tmdbId));
  // One lonely title does not make a row.
  const rows = (people.data ?? []).map((row) => ({ ...row, titles: fresh(row.titles) })).filter((row) => row.titles.length > 1);
  const similar = [...fresh(details.data?.similar), ...fresh(across.data)];
  return { rows, similar, best: blend(rows, similar), loading: details.isPending || people.isLoading || across.isLoading };
}
