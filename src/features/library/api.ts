import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import type { Summary } from '@/features/titles/api';
import { cache } from '@/lib/cache';
import { problemOf, problemText } from '@/lib/errors';
import { libraryKey } from '@/lib/keys';
import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import { isoDay } from './lists';
import type { DiaryEntry, LibraryItem, Place, RatingInput, Verdict, ViewingInput } from './types';

const diaryKey = (userId: string) => ['diary', userId] as const;
const DIARY_PAGE = 50;

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

async function loadLibrary(userId: string): Promise<LibraryItem[]> {
  try {
    const items = await call<LibraryItem[]>('my_library');
    cache.write(`library.${userId}`, items);
    return items;
  } catch (error) {
    const saved = problemOf(error) === 'offline' ? await cache.read<LibraryItem[]>(`library.${userId}`) : null;
    if (saved) return saved;
    throw error;
  }
}

export function useLibrary() {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: libraryKey(userId),
    enabled: userId !== '',
    queryFn: () => loadLibrary(userId),
    refetchOnReconnect: 'always',
  });
}

/** This person's own record of one title. Undefined while loading or when there is none. */
export function useLibraryItem(titleId: number) {
  const library = useLibrary();
  return { item: library.data?.find((item) => item.id === titleId), ready: library.isSuccess };
}

type ViewingRow = {
  id: number;
  watched_on: string;
  place: Place | null;
  titles: {
    id: number; tmdb_id: number; type: Summary['type']; name: string; year: number | null;
    poster_path: string | null; genres: string[]; score: number | null;
  };
};

export function useDiary() {
  const userId = useSession().session?.user.id ?? '';
  return useInfiniteQuery({
    queryKey: diaryKey(userId),
    enabled: userId !== '',
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<DiaryEntry[]> => {
      const { data, error } = await supabase
        .from('viewings')
        .select('id, watched_on, place, titles(id, tmdb_id, type, name, year, poster_path, genres, score)')
        .not('watched_on', 'is', null)
        .is('season', null)
        .order('watched_on', { ascending: false })
        .order('id', { ascending: false })
        .range(pageParam, pageParam + DIARY_PAGE - 1);
      if (error) throw error;
      return (data as unknown as ViewingRow[]).map((row) => ({
        id: row.id,
        watchedOn: row.watched_on,
        place: row.place,
        title: {
          id: row.titles.id, tmdbId: row.titles.tmdb_id, type: row.titles.type, name: row.titles.name, year: row.titles.year,
          posterPath: row.titles.poster_path, genres: row.titles.genres, score: row.titles.score, overview: '', releaseDate: null,
        },
      }));
    },
    getNextPageParam: (last, pages) => (last.length === DIARY_PAGE ? pages.length * DIARY_PAGE : undefined),
  });
}

export type VerdictTotals = Record<Verdict, number> & { total: number };
export const useVerdictTotals = (titleId: number) =>
  useQuery({
    queryKey: ['verdicts', titleId],
    queryFn: () => call<VerdictTotals | null>('title_verdicts', { p_title: titleId }),
  });

const blank: Omit<LibraryItem, keyof Summary> = {
  minutes: null, inWatchlist: false, watchlistedAt: null, favorite: false, favoritedAt: null, timesWatched: 0,
  lastWatchedOn: null, watchedThisYear: 0, verdict: null, stars: null, review: '', hasSpoiler: false,
  visibility: 'friends', note: null, noteAt: null,
};

const ratingArgs = (rating: RatingInput) => ({
  p_verdict: rating.verdict, p_stars: rating.stars, p_review: rating.review,
  p_spoiler: rating.hasSpoiler, p_visibility: rating.visibility,
});

/**
 * Everything a person can do with a title. Quick actions change the screen at once and
 * change it back if saving fails. The ones used in sheets throw, so the sheet stays open.
 */
export function useLibraryActions() {
  const userId = useSession().session?.user.id ?? '';
  const toast = useToast();

  const patch = (title: Summary, changes: Partial<LibraryItem>) =>
    queryClient.setQueryData<LibraryItem[]>(libraryKey(userId), (items) => {
      if (!items) return items;
      if (items.some((item) => item.id === title.id)) {
        return items.map((item) => (item.id === title.id ? { ...item, ...changes } : item));
      }
      return [...items, { ...blank, ...title, ...changes }];
    });
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: libraryKey(userId) }),
      queryClient.invalidateQueries({ queryKey: diaryKey(userId) }),
      queryClient.invalidateQueries({ queryKey: ['verdicts'] }),
    ]);

  const quick = async (title: Summary, changes: Partial<LibraryItem>, save: () => Promise<unknown>) => {
    await queryClient.cancelQueries({ queryKey: libraryKey(userId) });
    const before = queryClient.getQueryData<LibraryItem[]>(libraryKey(userId));
    patch(title, changes);
    try {
      await save();
      return true;
    } catch (error) {
      queryClient.setQueryData(libraryKey(userId), before);
      toast(problemText[problemOf(error)].body);
      return false;
    } finally {
      void refresh();
    }
  };

  const setWatchlist = async (title: Summary, on: boolean, quiet = false) => {
    const saved = await quick(
      title,
      on ? { inWatchlist: true, watchlistedAt: new Date().toISOString() } : { inWatchlist: false },
      () => call('set_library', { p_title: title.id, p_watchlist: on }),
    );
    if (saved && !quiet) toast(on ? 'Added to Watchlist' : 'Removed from Watchlist', () => void setWatchlist(title, !on, true));
  };
  const setFavorite = async (title: Summary, on: boolean, quiet = false) => {
    const saved = await quick(
      title,
      on ? { favorite: true, favoritedAt: new Date().toISOString() } : { favorite: false },
      () => call('set_library', { p_title: title.id, p_favorite: on }),
    );
    if (saved && !quiet) toast(on ? 'Added to Favorites' : 'Removed from Favorites', () => void setFavorite(title, !on, true));
  };

  /** Runs an undo or another late change, and reports a failure in the toast. */
  const later = (action: () => Promise<unknown>) => () =>
    void action().catch((error) => toast(problemText[problemOf(error)].body)).finally(() => void refresh());

  const logViewing = async (title: Summary, viewing: ViewingInput, rating: RatingInput | null) => {
    const receipt = await call<Record<string, unknown>>('log_viewing', {
      p_title: title.id, p_watched_on: viewing.watchedOn, p_place: viewing.place, ...(rating && ratingArgs(rating)),
    });
    await refresh();
    toast(`${title.name} marked as watched`, later(() => call('undo_viewing', { p_receipt: receipt })));
  };
  const saveRating = async (title: Summary, rating: RatingInput) => {
    await call('save_rating', { p_title: title.id, ...ratingArgs(rating) });
    await refresh();
    toast('Verdict saved');
  };
  const removeRating = async (title: Summary, old: RatingInput) => {
    const { error } = await supabase.from('ratings').delete().eq('title_id', title.id);
    if (error) throw error;
    await refresh();
    toast('Verdict removed', later(() => call('save_rating', { p_title: title.id, ...ratingArgs(old) })));
  };
  const saveNote = async (title: Summary, body: string, before: string | null) => {
    await call('save_note', { p_title: title.id, p_body: body });
    await refresh();
    if (body.trim()) toast('Note saved');
    else toast('Note deleted', later(() => call('save_note', { p_title: title.id, p_body: before ?? '' })));
  };
  const editViewing = async (entry: DiaryEntry, viewing: ViewingInput) => {
    const { error } = await supabase
      .from('viewings').update({ watched_on: viewing.watchedOn, place: viewing.place }).eq('id', entry.id);
    if (error) throw error;
    await refresh();
    toast('Diary updated');
  };
  const deleteViewing = async (entry: DiaryEntry) => {
    const { error } = await supabase.from('viewings').delete().eq('id', entry.id);
    if (error) throw error;
    const listed = queryClient.getQueryData<LibraryItem[]>(libraryKey(userId))?.find((i) => i.id === entry.title.id)?.inWatchlist;
    await refresh();
    toast('Removed from your diary', later(async () => {
      await call('log_viewing', { p_title: entry.title.id, p_watched_on: entry.watchedOn, p_place: entry.place });
      // Logging a viewing takes the title off the watchlist, so put it back if it was there.
      if (listed) await call('set_library', { p_title: entry.title.id, p_watchlist: true });
    }));
  };

  return { setWatchlist, setFavorite, logViewing, saveRating, removeRating, saveNote, editViewing, deleteViewing };
}

export const today = () => isoDay(new Date());
