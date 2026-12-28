import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import type { Summary } from '@/features/titles/api';
import { cache } from '@/lib/cache';
import { problemOf, problemText } from '@/lib/errors';
import { libraryKey } from '@/lib/keys';
import { queryClient } from '@/lib/query';
import { call, supabase } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import { withEpisodes } from './episodes';
import { isoDay } from './lists';
import type { DiaryEntry, DiaryRow, EpisodeRef, LibraryItem, RatingInput, Verdict, ViewingInput } from './types';

const diaryKey = (userId: string) => ['diary', userId] as const;
const DIARY_PAGE = 50;

// Filling the gaps keeps copies saved by an older version readable.
const loadLibrary = async (userId: string): Promise<LibraryItem[]> =>
  (await cache.orSaved(`library.${userId}`, () => call<LibraryItem[]>('my_library'))).map((item) => ({ ...blank, ...item }));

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
  return { item: library.data?.find((item) => item.id === titleId), ready: library.isSuccess, loading: library.isPending };
}

/** Pages hold single viewings. `groupDiary` turns them into entries. */
export function useDiary(tag?: string) {
  const userId = useSession().session?.user.id ?? '';
  return useInfiniteQuery({
    queryKey: [...diaryKey(userId), tag ?? null],
    enabled: userId !== '',
    initialPageParam: 0,
    queryFn: ({ pageParam }) => call<DiaryRow[]>('my_diary', { p_offset: pageParam, p_tag: tag ?? null }),
    getNextPageParam: (last, pages) => (last.length === DIARY_PAGE ? pages.length * DIARY_PAGE : undefined),
  });
}

export function useTags() {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({ queryKey: [...diaryKey(userId), 'tags'], enabled: userId !== '', queryFn: () => call<string[]>('my_tags') });
}

export type VerdictTotals = Record<Verdict, number> & { total: number };
export const useVerdictTotals = (titleId: number) =>
  useQuery({
    queryKey: ['verdicts', titleId],
    queryFn: () => call<VerdictTotals | null>('title_verdicts', { p_title: titleId }),
  });

const blank: Omit<LibraryItem, keyof Summary> = {
  minutes: null, inWatchlist: false, watchlistedAt: null, favorite: false, favoritedAt: null, timesWatched: 0,
  lastWatchedOn: null, watchedThisYear: 0, episodesSeen: {}, episodeMinutes: 0, lastEpisodeAt: null, seasons: [], verdict: null, stars: null, review: '', hasSpoiler: false,
  visibility: 'friends', note: null, noteAt: null,
};

const ratingArgs = (rating: RatingInput) => ({
  p_verdict: rating.verdict, p_stars: rating.stars, p_review: rating.review,
  p_spoiler: rating.hasSpoiler, p_visibility: rating.visibility,
});

// Quick actions still being saved. Reloading in the middle would undo the newer ones on screen.
let saving = 0;

export type EpisodeInput = EpisodeRef & { minutes: number | null };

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
      // Adding or watching a title also answers its recommendations.
      queryClient.invalidateQueries({ queryKey: ['social'] }),
    ]);

  const quick = async (title: Summary, changes: Partial<LibraryItem>, save: () => Promise<unknown>) => {
    saving += 1;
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
      saving -= 1;
      if (saving === 0) void refresh();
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
  const editViewing = async (entry: DiaryEntry, viewing: ViewingInput, tags: string[]) => {
    const { error } = await supabase
      .from('viewings').update({ watched_on: viewing.watchedOn, place: viewing.place }).in('id', entry.ids);
    if (error) throw error;
    await call('set_viewing_tags', { p_viewings: entry.ids, p_names: tags });
    await refresh();
    toast('Diary updated');
  };
  const deleteViewing = async (entry: DiaryEntry) => {
    const removed = await call<unknown[]>('delete_viewings', { p_ids: entry.ids });
    await refresh();
    toast('Removed from your diary', later(() => call('restore_viewings', { p_rows: removed })));
  };

  /** Ticks or unticks episodes. `watchedOn` puts them in the diary. */
  const setEpisodes = async (title: Summary, episodes: EpisodeInput[], on: boolean, watchedOn: string | null, message?: string) => {
    const seen = queryClient.getQueryData<LibraryItem[]>(libraryKey(userId))?.find((i) => i.id === title.id)?.episodesSeen ?? {};
    let undo: (() => Promise<unknown>) | undefined;
    const saved = await quick(title, { episodesSeen: withEpisodes(seen, episodes, on), ...(on && { lastEpisodeAt: new Date().toISOString() }) }, async () => {
      if (on) {
        const ids = await call<number[]>('log_episodes', { p_title: title.id, p_episodes: episodes, p_watched_on: watchedOn });
        if (ids.length > 0) undo = () => call('delete_viewings', { p_ids: ids });
        return;
      }
      const { data, error } = await supabase
        .from('viewings').select('id, season, episode').eq('title_id', title.id).in('season', [...new Set(episodes.map((e) => e.season))]);
      if (error) throw error;
      const ids = data.filter((row) => episodes.some((e) => e.season === row.season && e.episode === row.episode)).map((row) => row.id as number);
      if (ids.length === 0) return;
      const removed = await call<unknown[]>('delete_viewings', { p_ids: ids });
      undo = () => call('restore_viewings', { p_rows: removed });
    });
    if (saved && message) toast(message, undo && later(undo));
  };

  return { setWatchlist, setFavorite, logViewing, saveRating, removeRating, saveNote, editViewing, deleteViewing, setEpisodes };
}

export const today = () => isoDay(new Date());
