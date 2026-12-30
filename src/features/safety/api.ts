import { useQuery } from '@tanstack/react-query';

import { refreshStatus } from '@/features/account/api';
import { useSession } from '@/features/auth/session';
import { refreshSocial } from '@/features/social/api';
import type { Person } from '@/features/social/types';
import { queryClient } from '@/lib/query';
import { call } from '@/lib/supabase';

export type ReportKind = 'person' | 'review' | 'comment' | 'recommendation' | 'list' | 'group' | 'group_post' | 'plan_option';
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'fake' | 'other';
export type Decision = 'nothing' | 'remove' | 'suspend';
export type FeedbackKind = 'problem' | 'idea' | 'other';
/** `id` is the author's id for a review, together with `titleId`. */
export type Target = { kind: ReportKind; id: string | number; titleId?: number };

export type MyReport = { id: number; kind: ReportKind; reason: ReportReason; name: string | null; about: string | null; status: 'open' | 'closed'; createdAt: string };
export type Report = {
  id: number; kind: ReportKind; reason: ReportReason; details: string; status: 'open' | 'closed';
  outcome: 'nothing' | 'removed' | 'suspended' | 'account_deleted' | null; createdAt: string; closedAt: string | null;
  snapshot: { text?: string; about?: string; name?: string; username?: string; photoPath?: string | null };
  reporter: Person | null; reported: Person | null; suspended: boolean; earlier: number;
};
export type Feedback = { id: number; kind: FeedbackKind; body: string; version: string; done: boolean; createdAt: string; person: Person };
export type Inbox = { reports: Report[]; feedback: Feedback[]; suspended: { person: Person; reason: ReportReason; at: string }[] };

export const reportReasons: { value: ReportReason; label: string; detail: string }[] = [
  { value: 'harassment', label: 'Harassment or hate', detail: 'Insults, threats or bullying' },
  { value: 'inappropriate', label: 'Inappropriate content', detail: 'Sexual, violent or otherwise upsetting' },
  { value: 'spam', label: 'Spam', detail: 'Ads, scams or the same thing again and again' },
  { value: 'fake', label: 'Fake profile', detail: 'Pretending to be someone else' },
  { value: 'other', label: 'Something else', detail: 'Tell us in your own words' },
];
export const reasonLabel = (value: ReportReason) => reportReasons.find((r) => r.value === value)?.label ?? value;
export const kindLabel: Record<ReportKind, string> = {
  person: 'Profile', review: 'Review', comment: 'Comment', recommendation: 'Recommendation', list: 'List', group: 'Group', group_post: 'Group recommendation', plan_option: 'Movie night show',
};

export async function sendReport(target: Target, reason: ReportReason, details: string) {
  await call('send_report', { p_kind: target.kind, p_ref: String(target.id), p_reason: reason, p_details: details, p_title: target.titleId ?? null });
  await queryClient.invalidateQueries({ queryKey: ['my-reports'] });
}

export const sendFeedback = (kind: FeedbackKind, body: string, version: string) => call('send_feedback', { p_kind: kind, p_body: body, p_version: version });

export function useMyReports() {
  const userId = useSession().session?.user.id;
  return useQuery({ queryKey: ['my-reports', userId], enabled: Boolean(userId), queryFn: () => call<MyReport[]>('my_reports') });
}

export function useInbox() {
  const userId = useSession().session?.user.id;
  return useQuery({ queryKey: ['inbox', userId], enabled: Boolean(userId), staleTime: 0, queryFn: () => call<Inbox>('admin_inbox') });
}

const after = async (save: Promise<unknown>) => {
  await save;
  await Promise.all([queryClient.invalidateQueries({ queryKey: ['inbox'] }), refreshStatus(), refreshSocial()]);
};
export const decide = (report: Report, action: Decision) => after(call('admin_decide', { p_report: report.id, p_action: action }));
export const unsuspend = (person: Person) => after(call('admin_unsuspend', { p_person: person.id }));
export const markDone = (item: Feedback) => after(call('admin_feedback_done', { p_id: item.id, p_done: !item.done }));
