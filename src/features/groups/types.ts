import type { IconName } from '@/components/icon';
import type { Verdict } from '@/features/library/types';
import type { Person, Reason } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';

export const arts = [
  { value: 'popcorn', label: 'Popcorn', icon: 'popcorn', colors: ['#E2272E', '#5A0F13'] },
  { value: 'clapper', label: 'Clapperboard', icon: 'movie-open', colors: ['#3E5C76', '#141E29'] },
  { value: 'ticket', label: 'Ticket', icon: 'ticket-confirmation', colors: ['#C97B1D', '#45270A'] },
  { value: 'sofa', label: 'Sofa', icon: 'sofa', colors: ['#2E7D6B', '#0F2B25'] },
  { value: 'heart', label: 'Heart', icon: 'heart', colors: ['#C2377A', '#3F1028'] },
  { value: 'ghost', label: 'Ghost', icon: 'ghost', colors: ['#5B4AA8', '#1D1740'] },
  { value: 'rocket', label: 'Rocket', icon: 'rocket-launch', colors: ['#2B6CB0', '#0E2340'] },
  { value: 'star', label: 'Star', icon: 'star-four-points', colors: ['#A8892B', '#3A2F0C'] },
] as const satisfies readonly { value: string; label: string; icon: IconName; colors: readonly [string, string] }[];
export type Art = (typeof arts)[number]['value'];

export type Group = { id: number; name: string; description: string; art: Art; photoPath: string | null; createdAt: string; members: number };
export type GroupEvent = {
  kind: 'created' | 'joined' | 'added' | 'recommended' | 'watched' | 'rated';
  person: Person; title: Summary | null; at: string; verdict: Verdict | null; stars: number | null; note: string; reasons: Reason[];
  /** Only for a recommendation. */
  post?: number | null;
};
export type MyGroup = { group: Group; role: 'owner' | 'member'; titles: number; titleIds: number[]; faces: Person[]; latest: GroupEvent | null };
export type GroupInvite = { group: Group; by: Person };
export type GroupTitle = { title: Summary; addedBy: Person | null; addedAt: string; canRemove: boolean; minutes: number | null };
export type Member = { person: Person; role: 'owner' | 'member'; joinedAt: string };
export type GroupPage = {
  group: Group; role: 'owner' | 'member'; code: string | null; members: Member[]; titles: GroupTitle[]; activity: GroupEvent[];
};
export type Preview = { group: Group; member: boolean; owner: Person };
export type Highlights = { activity: (GroupEvent & { group: { id: number; name: string } })[]; picks: Summary[] };

export function eventText({ kind, title }: GroupEvent) {
  const name = title?.name ?? 'a title';
  switch (kind) {
    case 'created': return 'created the group';
    case 'joined': return 'joined the group';
    case 'added': return `added ${name}`;
    case 'recommended': return `recommended ${name}`;
    case 'watched': return `watched ${name}`;
    case 'rated': return `rated ${name}`;
  }
}

/** Titles anyone has watched since they were shared, and their total length counted once. */
export function groupStats(page: Pick<GroupPage, 'titles' | 'activity'>) {
  const seen = new Set(page.activity.filter((e) => e.kind === 'watched').map((e) => e.title?.id));
  const watched = page.titles.filter((t) => seen.has(t.title.id));
  return { watched: watched.length, minutes: watched.reduce((sum, t) => sum + (t.minutes ?? 0), 0) };
}

export const watchersOf = (activity: GroupEvent[], titleId: number) =>
  activity.filter((e) => e.kind === 'watched' && e.title?.id === titleId).map((e) => e.person);
