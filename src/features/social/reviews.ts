import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import type { Verdict, Visibility } from '@/features/library/types';
import type { ListItem } from '@/features/lists/api';
import type { Summary } from '@/features/titles/api';
import { problemOf, problemText } from '@/lib/errors';
import { call } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import { refreshSocial } from './api';
import type { Person } from './types';

export type Review = {
  verdict: Verdict; stars: number | null; review: string; hasSpoiler: boolean; at: string;
  likes: number; liked: boolean; comments: number;
};
type Opinions = { mine: Review | null; friends: { person: Person; review: Review }[] };
export type SharedListInfo = { id: number; name: string; description: string; count: number; posters: (string | null)[] };
type Shares = { reviews: { title: Summary; review: Review }[]; lists: SharedListInfo[] };
export type Comment = { id: number; person: Person; body: string; createdAt: string; canDelete: boolean };
export type ReviewPage = {
  author: Person; mine: boolean; title: Summary; review: Review; visibility: Visibility | null; likedBy: Person[]; comments: Comment[];
};
type SharedList = { id: number; name: string; description: string; owner: Person; items: ListItem[] };

/** All under "social", so anything that changes between friends reloads them. */
function useSocialQuery<T>(name: string, args: Record<string, unknown>, enabled = true) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({ queryKey: ['social', userId, name, args], enabled: enabled && userId !== '', queryFn: () => call<T>(name, args) });
}

export const useOpinions = (titleId: number) => useSocialQuery<Opinions>('title_opinions', { p_title: titleId });
export const useFriendShares = (personId: string, enabled: boolean) => useSocialQuery<Shares>('friend_shares', { p_person: personId }, enabled);
export const useReviewPage = (username: string, titleId: number) =>
  useSocialQuery<ReviewPage>('review_page', { p_username: username, p_title: titleId }, username !== '' && Number.isInteger(titleId));
export const useSharedList = (id: number) => useSocialQuery<SharedList>('shared_list', { p_list: id }, Number.isInteger(id));

export function useReviewActions() {
  const toast = useToast();
  return {
    like: async (author: string, titleId: number, on: boolean) => {
      try {
        await call('like_review', { p_author: author, p_title: titleId, p_on: on });
        await refreshSocial();
      } catch (error) {
        toast(problemText[problemOf(error)].body);
      }
    },
    /** These throw, so what was typed stays when saving fails. */
    comment: async (author: string, titleId: number, body: string) => {
      await call('add_comment', { p_author: author, p_title: titleId, p_body: body });
      await refreshSocial();
    },
    deleteComment: async (id: number) => {
      await call('delete_comment', { p_id: id });
      await refreshSocial();
      toast('Comment deleted');
    },
  };
}
