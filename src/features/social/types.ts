import type { IconName } from '@/components/icon';
import type { AppPerson, PersonState } from '@/features/people/api';
import type { Summary } from '@/features/titles/api';

export type Person = Omit<AppPerson, 'state'>;
export type RecommendationStatus = 'inbox' | 'accepted' | 'watched' | 'dismissed';
export type Recommendation = {
  id: number; sender: Person; title: Summary; note: string; reasons: Reason[];
  status: RecommendationStatus; createdAt: string; readAt: string | null;
};
export type Notice = {
  id: number; kind: 'friend_request' | 'friend_accepted' | 'recommendation' | 'recommendation_watched' | 'review_liked' | 'review_commented' | 'review_replied'
    | 'group_invite' | 'group_joined' | 'group_titles' | 'group_recommended' | 'group_owner'
    | 'group_plan' | 'group_plan_chosen' | 'group_plan_changed' | 'group_plan_cancelled';
  actor: Person; title: Summary | null; recommendationId: number | null; author: string | null;
  group: { id: number; name: string } | null; amount: number; createdAt: string; readAt: string | null;
};
export type PersonPage = {
  person: Person; state: PersonState | 'me'; bio: string | null; joinedAt: string | null; friendsSince: string | null;
  sent: { id: number; title: Summary; watched: boolean; createdAt: string }[];
};
export type Blocked = { person: Person; blockedAt: string };

export const reasons = [
  { value: 'story', label: 'Great story', icon: 'book-open-variant' },
  { value: 'acting', label: 'Acting', icon: 'drama-masks' },
  { value: 'visuals', label: 'Visuals', icon: 'image-filter-hdr' },
  { value: 'music', label: 'Music', icon: 'music' },
  { value: 'funny', label: 'Funny', icon: 'emoticon-lol-outline' },
  { value: 'emotional', label: 'Emotional', icon: 'heart-outline' },
  { value: 'twists', label: 'Twists', icon: 'rotate-3d-variant' },
  { value: 'comfort', label: 'Comfort watch', icon: 'sofa-outline' },
  { value: 'your_taste', label: 'Your taste', icon: 'account-heart-outline' },
] as const satisfies readonly { value: string; label: string; icon: IconName }[];
export type Reason = (typeof reasons)[number]['value'];
export const MAX_REASONS = 3;

export const firstName = (person: Person) => person.name.split(' ')[0] ?? person.name;

/** One entry for each title, keeping every friend who sent it. */
export const sendersOf = (all: Recommendation[], titleId: number) =>
  [...new Map(all.filter((r) => r.title.id === titleId && r.status !== 'dismissed').map((r) => [r.sender.id, r])).values()];

export function noticeText(notice: Notice) {
  const title = notice.title?.name ?? 'a title';
  const group = notice.group?.name ?? 'a group';
  switch (notice.kind) {
    case 'friend_request': return `${notice.actor.name} wants to be friends`;
    case 'friend_accepted': return `${notice.actor.name} accepted your friend request`;
    case 'recommendation': return `${notice.actor.name} recommended ${title}`;
    case 'recommendation_watched': return `${notice.actor.name} watched ${title}, which you recommended`;
    case 'review_liked': return `${notice.actor.name} liked your review of ${title}`;
    case 'review_commented': return `${notice.actor.name} commented on your review of ${title}`;
    case 'review_replied': return `${notice.actor.name} replied on their review of ${title}`;
    case 'group_invite': return `${notice.actor.name} invited you to ${group}`;
    case 'group_joined': return `${notice.actor.name} joined ${group}`;
    case 'group_titles': return notice.amount > 1 ? `${notice.amount} new titles in ${group}` : `${notice.actor.name} added ${title} to ${group}`;
    case 'group_recommended': return `${notice.actor.name} recommended ${title} to ${group}`;
    case 'group_plan': return `${notice.actor.name} is planning ${title} with ${group}. Vote for a show`;
    case 'group_plan_chosen': return `${notice.actor.name} chose the show for ${title} in ${group}. Are you going?`;
    case 'group_plan_changed': return `The plan for ${title} in ${group} changed. Have another look`;
    case 'group_plan_cancelled': return `${notice.actor.name} cancelled ${title} in ${group}`;
    case 'group_owner': return `You are now the owner of ${group}`;
  }
}
