import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { refreshSocial } from '@/features/social/api';
import { problemOf, problemText } from '@/lib/errors';
import { call } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

import type { Plan, PlanOption, ShowInput } from './types';

/** Under "social", so it reloads together with the group. */
export function usePlans(groupId: number) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: ['social', userId, 'group_plans', groupId],
    enabled: userId !== '' && Number.isInteger(groupId),
    refetchInterval: 60 * 1000,
    queryFn: () => call<Plan[]>('group_plans', { p_group: groupId }),
  });
}

/** What went wrong, in the words of this feature. */
export const planProblem = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'P0423' ? 'Use a link from BookMyShow, District, PVR INOX or Cinepolis.'
    : problemOf(error) === 'too_many' ? 'That is too many. A group can have 5 plans at a time, and a plan 10 shows.'
      : (error as { code?: string } | null)?.code === '22023' ? 'Someone changed this plan. Close this and look again.' : problemText[problemOf(error)].body;

const show = (s: ShowInput) => ({ p_cinema: s.cinema, p_starts: s.startsAt, p_price: s.price, p_link: s.link || null, p_note: s.note });

export function usePlanActions() {
  const toast = useToast();
  const save = async <T,>(name: string, args: Record<string, unknown>) => {
    try {
      return await call<T>(name, args);
    } finally {
      // Also after a refusal, because that usually means someone else changed the plan.
      await refreshSocial();
    }
  };
  const quick = async (work: Promise<unknown>, message?: string) => {
    try {
      await work;
      if (message) toast(message);
    } catch (error) {
      toast(planProblem(error));
    }
  };
  return {
    start: (group: number, title: number, input: ShowInput) => save<number>('start_plan', { p_group: group, p_title: title, ...show(input) }),
    addOption: (plan: Plan, input: ShowInput) => save('add_plan_option', { p_plan: plan.id, ...show(input) }),
    editOption: (option: PlanOption, input: ShowInput) => save('edit_plan_option', { p_option: option.id, ...show(input) }),
    removeOption: (option: PlanOption) => save('remove_plan_option', { p_option: option.id }),
    choose: (plan: Plan, option: PlanOption | null) => save('choose_plan_option', { p_plan: plan.id, p_option: option?.id ?? null }),
    cancel: (plan: Plan) => save('cancel_plan', { p_plan: plan.id }),
    vote: (option: PlanOption, on: boolean) => quick(save('vote_plan_option', { p_option: option.id, p_on: on })),
    answer: (plan: Plan, going: boolean) => quick(save('answer_plan', { p_plan: plan.id, p_going: going }), going ? 'You are going' : 'You cannot go'),
    book: (plan: Plan, booked: boolean) => quick(save('book_plan', { p_plan: plan.id, p_booked: booked }), booked ? 'Marked as booked' : 'No longer booked'),
  };
}
