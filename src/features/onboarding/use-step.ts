import { saveProfile } from '@/features/auth/api';
import { type Profile, type Step, useSession } from '@/features/auth/session';
import { problemOf, problemText } from '@/lib/errors';
import { profileKey } from '@/lib/keys';
import { queryClient } from '@/lib/query';
import { useAction } from '@/lib/use-action';

/** Saves a step's answers, then moves on. The onboarding layout shows whatever step is current. */
export function useStep(next: Step) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const action = useAction((error) => problemText[problemOf(error)].body);
  const go = (save?: () => Promise<unknown>) =>
    action.run(async () => {
      await save?.();
      await saveProfile(userId, { onboarding_step: next });
    });
  /** Going back changes only what is on screen; the saved step stays the same. */
  const back = (to: Step) =>
    queryClient.setQueryData<Profile>(profileKey(userId), (old) => (old ? { ...old, onboarding_step: to } : old));
  return { ...action, userId, go, back };
}
