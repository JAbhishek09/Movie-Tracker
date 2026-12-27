import { Redirect } from 'expo-router';

import { AgeForm } from '@/components/age-form';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { confirmAdult, logOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { stepRoutes } from '@/features/onboarding/steps';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

/** Sends people to the step they stopped at. */
export default function Resume() {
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
  return <Redirect href={stepRoutes[profile.onboarding_step]} />;
}
