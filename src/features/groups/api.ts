import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { refreshSocial } from '@/features/social/api';
import type { Reason } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';
import { plural } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { call } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import type { Art, Group, GroupInvite, GroupPage, Highlights, Member, MyGroup, Preview } from './types';

const MINUTE = 60 * 1000;

/** Kept under "social", so anything that involves other people reloads them together. */
function useGroupQuery<T>(name: string, args: Record<string, unknown>, options: { enabled?: boolean; live?: boolean } = {}) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: ['social', userId, name, args],
    enabled: (options.enabled ?? true) && userId !== '',
    refetchInterval: options.live ? MINUTE : false,
    queryFn: () => call<T>(name, args),
  });
}

export const useMyGroups = () => useGroupQuery<{ groups: MyGroup[]; invites: GroupInvite[] }>('my_groups', {}, { live: true });
export const useGroupPage = (id: number) => useGroupQuery<GroupPage>('group_page', { p_group: id }, { enabled: Number.isInteger(id), live: true });
export const useHighlights = () => useGroupQuery<Highlights>('group_highlights', {}, { live: true });

/** Not kept under "social": every look counts towards the limit on guessing links. */
export function usePreview(code: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: ['group-preview', userId, code],
    enabled: code !== '' && userId !== '',
    retry: false,
    queryFn: () => call<Preview | null>('group_preview', { p_code: code }),
  });
}

export function useGroupActions() {
  const toast = useToast();
  const save = async <T,>(name: string, args: Record<string, unknown>) => {
    const answer = await call<T>(name, args);
    await refreshSocial();
    return answer;
  };
  /** Reports a problem in a toast. The others throw, so their sheet or form stays open. */
  const quick = async (work: () => Promise<unknown>, message?: string) => {
    try {
      await work();
      if (message) toast(message);
      return true;
    } catch (error) {
      toast(problemOf(error) === 'too_many' ? 'That group is full.' : problemText[problemOf(error)].body);
      return false;
    }
  };
  const add = (group: Pick<Group, 'id' | 'name'>, title: Summary) =>
    quick(async () => {
      const added = await save<boolean>('add_to_group', { p_group: group.id, p_title: title.id });
      toast(added ? `${title.name} added to ${group.name}` : `Already shared in ${group.name}`);
    });

  return {
    add,
    remove: (group: Group, title: Summary) =>
      quick(() => save('remove_from_group', { p_group: group.id, p_title: title.id }), `Removed from ${group.name}`),
    answer: ({ group }: GroupInvite, accept: boolean) =>
      quick(() => save('answer_group_invite', { p_group: group.id, p_accept: accept }), accept ? `You joined ${group.name}` : 'Invitation declined'),
    saveGroup: (name: string, description: string, art: Art, photo: string | null, id?: number) =>
      save<number>('save_group', { p_name: name, p_description: description, p_art: art, p_photo: photo, p_group: id ?? null }),
    join: (code: string) => save<number>('join_group', { p_code: code }),
    invite: async (group: Group, people: string[]) => {
      const sent = await save<number>('invite_to_group', { p_group: group.id, p_people: people });
      toast(sent > 0 ? `${plural(sent, 'invitation')} sent` : 'They are already invited, or cannot be invited');
    },
    setLink: (group: Group, action: 'new' | 'off') => save('set_group_link', { p_group: group.id, p_action: action }),
    recommend: (group: number, title: Summary, note: string, why: Reason[]) =>
      save('recommend_to_group', { p_group: group, p_title: title.id, p_note: note, p_reasons: why }),
    leave: (group: Group) => save('leave_group', { p_group: group.id }),
    removeMember: (group: Group, { person }: Member) => save('remove_group_member', { p_group: group.id, p_person: person.id }),
    handOver: (group: Group, { person }: Member) => save('transfer_group', { p_group: group.id, p_person: person.id }),
    deleteGroup: (group: Group, name: string) => save('delete_group', { p_group: group.id, p_name: name }),
  };
}
