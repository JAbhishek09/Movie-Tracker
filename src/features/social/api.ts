import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { myPeople } from '@/features/people/api';
import type { Summary } from '@/features/titles/api';
import { plural } from '@/features/titles/format';
import { cache } from '@/lib/cache';
import { problemOf, problemText } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { call } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import type { Blocked, Notice, Person, PersonPage, Reason, Recommendation } from './types';

const MINUTE = 60 * 1000;
const key = (userId: string, ...rest: string[]) => ['social', userId, ...rest];
const useUserId = () => useSession().session?.user.id ?? '';

/** Everything that involves other people. Also run after library changes, which can answer a recommendation. */
export const refreshSocial = () =>
  Promise.all([['social'], ['my-people'], ['people-search']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));

export function useRecommendations() {
  const userId = useUserId();
  return useQuery({
    queryKey: key(userId, 'recommendations'),
    enabled: userId !== '',
    refetchInterval: MINUTE,
    refetchOnReconnect: 'always',
    queryFn: () => cache.orSaved(`recommendations.${userId}`, () => call<Recommendation[]>('my_recommendations')),
  });
}

export function useNotices() {
  const userId = useUserId();
  return useQuery({
    queryKey: key(userId, 'notices'),
    enabled: userId !== '',
    refetchInterval: MINUTE,
    refetchOnReconnect: 'always',
    queryFn: () => call<Notice[]>('my_notifications'),
  });
}
export const useUnread = () => useNotices().data?.filter((n) => !n.readAt).length ?? 0;

export function usePeople() {
  const userId = useUserId();
  return useQuery({ queryKey: key(userId, 'people'), enabled: userId !== '', refetchInterval: MINUTE, queryFn: myPeople });
}

export function usePersonPage(username: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: key(userId, 'page', username.toLowerCase()),
    enabled: userId !== '' && username !== '',
    queryFn: () => call<PersonPage>('person_page', { p_username: username }),
  });
}

export function useBlocks() {
  const userId = useUserId();
  return useQuery({ queryKey: key(userId, 'blocks'), enabled: userId !== '', queryFn: () => call<Blocked[]>('my_blocks') });
}

export function useSocialActions() {
  const toast = useToast();
  /** Saves, reloads, and reports a problem in a toast. Returns whether it worked. */
  const quick = async (save: () => Promise<unknown>, message?: string, undo?: () => void) => {
    try {
      await save();
      await refreshSocial();
      if (message) toast(message, undo);
      return true;
    } catch (error) {
      toast(problemText[problemOf(error)].body);
      return false;
    }
  };

  return {
    /** Sends a request, or accepts the one they sent. */
    connect: (person: Person) => quick(() => call('request_connection', { target: person.id })),
    /** Cancels, declines or ends, depending on where things stand. */
    disconnect: (person: Person, message?: string) => quick(() => call('remove_connection', { target: person.id }), message),
    block: (person: Person) => quick(() => call('block_person', { target: person.id }), `${person.name} is blocked`),
    unblock: (person: Person) => quick(() => call('unblock_person', { target: person.id }), `${person.name} is unblocked`),
    dismiss: (item: Recommendation) => quick(() => call('answer_recommendation', { p_id: item.id, p_action: 'dismiss' }), 'Dismissed. They will not be told',
      () => void quick(() => call('answer_recommendation', { p_id: item.id, p_action: 'restore' }))),
    restore: (item: Recommendation) => quick(() => call('answer_recommendation', { p_id: item.id, p_action: 'restore' })),
    alreadyWatched: (item: Recommendation) => quick(() => call('answer_recommendation', { p_id: item.id, p_action: 'watched' }), 'Moved to Watched'),
    readRecommendations: (id?: number) => quick(() => call('read_recommendations', { p_id: id ?? null })),
    readNotices: (id?: number) => quick(() => call('read_notifications', { p_id: id ?? null })),
    /** Throws, so the sheet stays open when it fails. */
    recommend: async (title: Summary, to: string[], note: string, why: Reason[]) => {
      const { sent, skipped } = await call<{ sent: number; skipped: number }>('send_recommendation', {
        p_title: title.id, p_to: to, p_note: note, p_reasons: why,
      });
      await refreshSocial();
      const waiting = skipped > 0 ? `${plural(skipped, 'friend')} already ${skipped === 1 ? 'has' : 'have'} it from you` : '';
      toast(sent > 0 ? `${title.name} sent to ${plural(sent, 'friend')}${waiting && `. ${waiting}`}` : waiting);
    },
  };
}
