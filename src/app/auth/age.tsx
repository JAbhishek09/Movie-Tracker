import { router } from 'expo-router';

import { AgeForm } from '@/components/age-form';
import { Progress } from '@/components/progress';
import { goBack, Header, Screen } from '@/components/screen';
import { pendingBirthDate } from '@/features/auth/pending';
import { ONBOARDING_STEPS } from '@/features/onboarding/steps';

export default function Age() {
  return (
    <Screen header={<Header onBack={goBack} center={<Progress step={2} total={ONBOARDING_STEPS} />} />}>
      <AgeForm
        onAdult={(birthDate) => {
          pendingBirthDate.set(birthDate);
          router.push('/auth/sign-up');
        }}
      />
    </Screen>
  );
}
