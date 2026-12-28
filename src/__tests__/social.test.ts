import { invitedBy, inviteText } from '@/features/social/invite-link';
import { noticeText, type Recommendation, sendersOf } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';
import { timeAgo } from '@/features/titles/format';

const title = (id: number) => ({ id, name: `T${id}` }) as Summary;
const person = (id: string) => ({ id, username: id, name: id.toUpperCase(), photo_path: null });
const rec = (id: number, sender: string, titleId: number, status: Recommendation['status'] = 'inbox'): Recommendation => ({
  id, sender: person(sender), title: title(titleId), note: '', reasons: [], status, createdAt: '', readAt: null,
});

test('invite links carry a username and nothing else is mistaken for one', () => {
  expect(invitedBy(inviteText('a.b.1'))).toBe('a.b.1');
  expect(invitedBy('https://kyadekhu.expo.app/u/Asha/?x=1')).toBe('asha');
  expect(invitedBy('movietracker://u/asha')).toBe('asha');
  for (const url of [null, 'https://kyadekhu.expo.app/', 'https://kyadekhu.expo.app/u/ab', 'https://kyadekhu.expo.app/u/asha/more', 'https://kyadekhu.expo.app/title/tv/1396']) {
    expect(invitedBy(url)).toBeNull();
  }
});

test('each friend is listed once for a title, without dismissed ones', () => {
  const all = [rec(1, 'a', 7), rec(2, 'a', 7, 'watched'), rec(3, 'b', 7, 'dismissed'), rec(4, 'c', 7, 'accepted'), rec(5, 'd', 8)];
  expect(sendersOf(all, 7).map((r) => r.sender.id)).toEqual(['a', 'c']);
});

test('notification wording', () => {
  const base = { id: 1, actor: person('asha'), title: title(3), recommendationId: 1, author: null, createdAt: '', readAt: null };
  expect(noticeText({ ...base, kind: 'recommendation' })).toBe('ASHA recommended T3');
  expect(noticeText({ ...base, kind: 'review_commented', author: 'me' })).toBe('ASHA commented on your review of T3');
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
