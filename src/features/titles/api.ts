import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { AppError, type Problem } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type { Availability, Details, DirectLink, Episode, ForYou, Maker, MakerRow, Offer, OfferKind, Page, Person, Season, Service, Suggestion, Summary, TitleType } from '../../../supabase/functions/tmdb/handler';

export type { Availability, Details, DirectLink, Episode, ForYou, Maker, MakerRow, Offer, OfferKind, Page, Person, Season, Service, Suggestion, Summary, TitleType };
export type SearchTab = 'all' | 'movie' | 'tv' | 'person';
export type Sort = 'popular' | 'rating' | 'newest';
export type Filters = { year?: number; language?: string; minScore?: number };

const problems: Record<string, Problem> = {
  not_configured: 'not_configured',
  not_found: 'not_found',
  too_many_requests: 'too_many',
  signed_out: 'signed_out',
};

export async function tmdb<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('tmdb', { body });
  if (!error) return data as T;
  if (error instanceof FunctionsFetchError) throw new AppError('offline');
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const { code = '' } = (await response.json().catch(() => ({}))) as { code?: string };
    // A 404 with no code of ours means the function has not been deployed.
    if (response.status === 404 && !code.startsWith('not_found')) throw new AppError('not_configured');
    if (response.status === 401) throw new AppError('signed_out');
    throw new AppError(problems[code] ?? 'server');
  }
  throw new AppError('server');
}

const nextPage = <T,>(last: Page<T>) => (last.page < last.totalPages ? last.page + 1 : undefined);

export function useSearch(query: string, tab: SearchTab) {
  return useInfiniteQuery({
    queryKey: ['search', tab, query],
    enabled: query.length > 0,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => tmdb<Page<Summary | Person>>({ action: 'search', query, tab, page: pageParam }),
    getNextPageParam: nextPage,
  });
}

export function useBrowse(genre: string | undefined, type: TitleType, sort: Sort, filters: Filters = {}) {
  return useInfiniteQuery({
    queryKey: ['browse', genre, type, sort, filters],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      tmdb<Page<Summary>>({ action: 'browse', genre, type, sort, page: pageParam, ...filters }),
    getNextPageParam: nextPage,
  });
}

export const useTrending = () =>
  useQuery({ queryKey: ['trending'], queryFn: () => tmdb<Page<Summary>>({ action: 'trending' }) });

export const useTitle = (type: TitleType, tmdbId: number) =>
  useQuery({
    queryKey: ['title', type, tmdbId],
    queryFn: () => tmdb<Details>({ action: 'title', type, tmdbId }),
  });

export const seasonQuery = (tmdbId: number, season: number | undefined) =>
  queryOptions({
    queryKey: ['season', tmdbId, season],
    enabled: season !== undefined,
    queryFn: () => tmdb<Episode[]>({ action: 'season', tmdbId, season }),
  });
export const useSeason = (tmdbId: number, season: number | undefined) => useQuery(seasonQuery(tmdbId, season));

export const usePerson = (personId: number) =>
  useQuery({
    queryKey: ['person', personId],
    queryFn: () => tmdb<Person & { titles: Summary[] }>({ action: 'person', personId }),
  });

/** Joins pages and drops repeats, which TMDB can return when rankings shift. */
export function joinPages<T extends { id: number }>(pages: Page<T>[] | undefined): T[] {
  return [...new Map((pages ?? []).flatMap((p) => p.items).map((item) => [item.id, item])).values()];
}
