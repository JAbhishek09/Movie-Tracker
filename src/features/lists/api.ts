import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import type { Visibility } from '@/features/library/types';
import type { Summary } from '@/features/titles/api';
import { cache } from '@/lib/cache';
import { problemOf, problemText } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { call, supabase } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

export type ListItem = { note: string; position: number; title: Summary };
export type CustomList = { id: number; name: string; description: string; visibility: Visibility; items: ListItem[] };

const key = (userId: string | undefined) => ['lists', userId] as const;

export function useLists() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: key(userId),
    enabled: Boolean(userId),
    queryFn: () => cache.orSaved(`lists.${userId}`, () => call<CustomList[]>('my_lists')),
    refetchOnReconnect: 'always',
  });
}

/** Moves one item up or down by one place. */
export function moved<T>(items: T[], from: number, by: 1 | -1): T[] {
  const to = from + by;
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item === undefined || to < 0 || to >= items.length) return items;
  next.splice(to, 0, item);
  return next;
}

export function useListActions() {
  const userId = useSession().session?.user.id;
  const toast = useToast();
  const refresh = () => queryClient.invalidateQueries({ queryKey: key(userId) });
  const report = (error: unknown) => toast(problemText[problemOf(error)].body);

  const saveList = async (name: string, description: string, visibility: Visibility, list?: number) => {
    const id = await call<number>('save_list', { p_name: name, p_description: description, p_list: list ?? null, p_visibility: visibility });
    await refresh();
    return id;
  };
  const deleteList = async (list: CustomList) => {
    const { error } = await supabase.from('lists').delete().eq('id', list.id);
    if (error) throw error;
    await refresh();
    toast(`Deleted “${list.name}”`);
  };
  const add = async (list: number, title: Summary, old?: ListItem) => {
    await call('add_to_list', { p_list: list, p_title: title.id, p_note: old?.note ?? '', p_position: old?.position ?? null });
    await refresh();
  };
  const remove = async (list: CustomList, item: ListItem) => {
    const { error } = await supabase.from('list_items').delete().eq('list_id', list.id).eq('title_id', item.title.id);
    if (error) throw error;
    await refresh();
    toast(`Removed from “${list.name}”`, () => void add(list.id, item.title, item).catch(report));
  };
  const saveNote = async (list: number, title: number, note: string) => {
    const { error } = await supabase.from('list_items').update({ note: note.trim() }).eq('list_id', list).eq('title_id', title);
    if (error) throw error;
    await refresh();
  };
  /** Changes the screen at once, and puts the old order back if saving fails. */
  const reorder = async (list: CustomList, items: ListItem[]) => {
    await queryClient.cancelQueries({ queryKey: key(userId) });
    queryClient.setQueryData<CustomList[]>(key(userId), (lists) => lists?.map((l) => (l.id === list.id ? { ...l, items } : l)));
    try {
      await call('order_list', { p_list: list.id, p_titles: items.map((i) => i.title.id) });
    } catch (error) {
      report(error);
      await refresh();
    }
  };
  return { saveList, deleteList, add, remove, saveNote, reorder, report };
}
