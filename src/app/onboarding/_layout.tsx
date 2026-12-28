import type { ComponentType } from 'react';

import { AgeForm } from '@/components/age-form';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { confirmAdult, logOut } from '@/features/auth/api';
import { type Step, useSession } from '@/features/auth/session';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

import GenresStep from './genres';
import PeopleStep from './people';
import ProfileStep from './profile';
import SummaryStep from './summary';
import TasteStep from './taste';

const steps: Record<Exclude<Step, 'done'>, ComponentType> = {
  profile: ProfileStep,
  genres: GenresStep,
  taste: TasteStep,
  people: PeopleStep,
  summary: SummaryStep,
};

/**
 * Shows the step saved on the account, whatever the address says. There is no
 * navigation between steps on purpose: a redirect made while the app swaps from
 * login to onboarding can be lost, which left a blank screen.
 */
export default function Onboarding() {
  const { profile, session } = useSession();
  const { busy, error, run } = useAction(authMessage);
  if (!profile || !session) return null;

  // Reached when someone signs up with Google, or closed the app before the check.
  if (!profile.adult_confirmed_at) {
    const check = (birthDate: string) => void run(async () => void (await confirmAdult(session.user.id, birthDate)));
    return (
      <Screen footer={<Button kind="link" label="Log out" onPress={() => void logOut()} />}>
        <AgeForm onAdult={check} onUnderAge={check} busy={busy} error={error} />
      </Screen>
    );
  }
  if (profile.onboarding_step === 'done') return null;
  const Current = steps[profile.onboarding_step];
  return <Current />;
}
