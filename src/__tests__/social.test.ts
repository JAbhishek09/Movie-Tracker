import { groupStats, watchersOf, type GroupEvent } from '@/features/groups/types';
import { groupCode, groupInviteText, groupLink, invitedTo, inviteText } from '@/features/social/invite-link';
import { noticeText, type Recommendation, sendersOf } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';
import { timeAgo } from '@/features/titles/format';

const title = (id: number) => ({ id, name: `T${id}` }) as Summary;
const person = (id: string) => ({ id, username: id, name: id.toUpperCase(), photo_path: null });
const rec = (id: number, sender: string, titleId: number, status: Recommendation['status'] = 'inbox'): Recommendation => ({
  id, sender: person(sender), title: title(titleId), note: '', reasons: [], status, createdAt: '', readAt: null,
});

test('invitation links lead to one page and nothing else is mistaken for one', () => {
  const code = '0123456789abcdef0123456789abcdef';
  expect(invitedTo(inviteText('a.b.1'))).toBe('/u/a.b.1');
  expect(invitedTo('https://kyadekhu.expo.app/u/Asha/?x=1')).toBe('/u/asha');
  expect(invitedTo('movietracker://u/asha')).toBe('/u/asha');
  expect(invitedTo(groupInviteText('Movie Night', code))).toBe(`/join/${code}`);
  expect(invitedTo(`/join/${code}`)).toBe(`/join/${code}`);
  for (const url of [null, 'asha', code, 'https://kyadekhu.expo.app/', 'https://kyadekhu.expo.app/u/ab', 'https://kyadekhu.expo.app/u/asha/more', 'https://kyadekhu.expo.app/join/short']) {
    expect(invitedTo(url)).toBeNull();
  }
  expect(groupCode(` ${code.toUpperCase()} `)).toBe(code);
  expect(groupCode(groupLink(code))).toBe(code);
  expect(groupCode(`x${code}`)).toBeNull();
});

test('group totals count each title once', () => {
  const event = (kind: GroupEvent['kind'], who: string, id: number): GroupEvent => ({ kind, person: person(who), title: title(id), at: '', verdict: null, stars: null, note: '', reasons: [] });
  const shared = (id: number, minutes: number | null) => ({ title: title(id), addedBy: null, addedAt: '', canRemove: false, minutes });
  const activity = [event('watched', 'a', 1), event('watched', 'b', 1), event('rated', 'a', 2), event('watched', 'a', 3), event('watched', 'a', 9)];
  expect(groupStats({ titles: [shared(1, 100), shared(2, 50), shared(3, null)], activity })).toEqual({ watched: 2, minutes: 100 });
  expect(watchersOf(activity, 1).map((p) => p.id)).toEqual(['a', 'b']);
});

test('each friend is listed once for a title, without dismissed ones', () => {
  const all = [rec(1, 'a', 7), rec(2, 'a', 7, 'watched'), rec(3, 'b', 7, 'dismissed'), rec(4, 'c', 7, 'accepted'), rec(5, 'd', 8)];
  expect(sendersOf(all, 7).map((r) => r.sender.id)).toEqual(['a', 'c']);
});

test('notification wording', () => {
  const base = { id: 1, actor: person('asha'), title: title(3), recommendationId: 1, author: null, group: { id: 1, name: 'Night' }, amount: 1, createdAt: '', readAt: null };
  expect(noticeText({ ...base, kind: 'recommendation' })).toBe('ASHA recommended T3');
  expect(noticeText({ ...base, kind: 'review_commented', author: 'me' })).toBe('ASHA commented on your review of T3');
  expect(noticeText({ ...base, kind: 'group_titles' })).toBe('ASHA added T3 to Night');
  expect(noticeText({ ...base, kind: 'group_titles', amount: 4 })).toBe('4 new titles in Night');
  expect(noticeText({ ...base, kind: 'friend_request', title: null })).toBe('ASHA wants to be friends');
});

test('how long ago', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  expect(timeAgo('2026-12-28T11:59:40Z', now)).toBe('just now');
  expect(timeAgo('2026-12-28T11:15:00Z', now)).toBe('45m ago');
  expect(timeAgo('2026-12-28T02:00:00Z', now)).toBe('10h ago');
  expect(timeAgo('2026-12-25T12:00:00Z', now)).toBe('3d ago');
  expect(timeAgo('2026-12-01T12:00:00Z', now)).toBe('on 1 December 2026');
});
