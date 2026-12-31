import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { today, useLibrary } from '@/features/library/api';
import { type ForYou, type MakerRow, type Summary, type TitleType, tmdb, useTitle } from '@/features/titles/api';

import { blend, isDone, leadsOf, pickSeeds, rowsOf } from './pick';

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
  return { rows: query.data && items ? rowsOf(query.data, items, kind) : [], loading: query.isLoading };
}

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
  const across = useQuery({
    queryKey: ['across', type, tmdbId],
    enabled: details.isSuccess,
    staleTime: 12 * HOUR,
    queryFn: () => tmdb<Summary[]>({ action: 'across', type, tmdbId }),
  });
  const done = new Set((items ?? []).filter(isDone).map((item) => item.id));
  const fresh = (titles: Summary[] = []) => titles.filter((t) => !done.has(t.id) && !(t.type === type && t.tmdbId === tmdbId));
  // One lonely title does not make a row.
  const rows = (people.data ?? []).map((row) => ({ ...row, titles: fresh(row.titles) })).filter((row) => row.titles.length > 1);
  const similar = [...fresh(details.data?.similar), ...fresh(across.data)];
  return { rows, similar, best: blend(rows, similar), loading: details.isPending || people.isLoading || across.isLoading };
}
