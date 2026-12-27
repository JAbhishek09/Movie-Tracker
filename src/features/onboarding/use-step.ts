import { router } from 'expo-router';

import { saveProfile } from '@/features/auth/api';
import { type Step, useSession } from '@/features/auth/session';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

import { stepRoutes } from './steps';

/** Saves a step's answers, remembers where the person is, then moves on. */
export function useStep(next: Step) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const action = useAction((error) => problemText[problemOf(error)].body);
  const go = (save?: () => Promise<unknown>) =>
    action.run(async () => {
      await save?.();
      await saveProfile(userId, { onboarding_step: next });
      if (next !== 'done') router.push(stepRoutes[next]);
    });
  return { ...action, userId, go };
}
