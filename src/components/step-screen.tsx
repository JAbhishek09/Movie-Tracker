import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { ONBOARDING_STEPS } from '@/features/onboarding/steps';

import { Button } from './button';
import { Progress } from './progress';
import { Header, Screen } from './screen';
import { Txt } from './text';

type Props = {
  step: number;
  children: ReactNode;
  back?: '/onboarding/profile' | '/onboarding/genres' | '/onboarding/taste' | '/onboarding/people';
  action: { label: string; onPress: () => void; disabled?: boolean };
  onSkip?: () => void;
  note?: string;
  busy: boolean;
  error: string | null;
};

export function StepScreen({ step, children, back, action, onSkip, note, busy, error }: Props) {
  return (
    <Screen
      header={
        <Header
          // Replace, because someone resuming here has no earlier screen to go back to.
          onBack={back ? () => router.replace(back) : undefined}
          center={<Progress step={step} total={ONBOARDING_STEPS} />}
        />
      }
      footer={
        <>
          {note && <Txt variant="small" tone="muted" center>{note}</Txt>}
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label={action.label} disabled={action.disabled} busy={busy} onPress={action.onPress} />
          {onSkip && <Button kind="link" label="Skip for now" disabled={busy} onPress={onSkip} />}
        </>
      }>
      {children}
    </Screen>
  );
}
