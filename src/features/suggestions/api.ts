import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { today, useLibrary } from '@/features/library/api';
import { type Details, type ForYou, type MakerRow, tmdb } from '@/features/titles/api';

import { isDone, leadsOf, pickSeeds, rowsOf } from './pick';

const HOUR = 60 * 60 * 1000;

export function useForYou() {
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
  return { rows: query.data && items ? rowsOf(query.data, items) : [], loading: query.isLoading };
}

/** Other titles by the people who made this one, without those already seen. */
export function useMoreFrom({ type, tmdbId, makers }: Details) {
  const leads = leadsOf(makers);
  const items = useLibrary().data;
  const done = new Set((items ?? []).filter(isDone).map((item) => item.id));
  const { data } = useQuery({
    queryKey: ['more-from', type, tmdbId],
    enabled: leads.length > 0,
    staleTime: 12 * HOUR,
    queryFn: () => tmdb<MakerRow[]>({ action: 'more_from', type, tmdbId, makers: leads }),
  });
  return (data ?? []).map((row) => ({ ...row, titles: row.titles.filter((t) => !done.has(t.id)).slice(0, 12) })).filter((row) => row.titles.length > 0);
}
