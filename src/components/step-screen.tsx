import { type ReactNode, useEffect } from 'react';
import { BackHandler } from 'react-native';

import { ONBOARDING_STEPS } from '@/features/onboarding/steps';

import { Button } from './button';
import { Progress } from './progress';
import { Header, Screen } from './screen';
import { Txt } from './text';

type Props = {
  step: number;
  children: ReactNode;
  onBack?: () => void;
  action: { label: string; onPress: () => void; disabled?: boolean };
  onSkip?: () => void;
  note?: string;
  busy: boolean;
  error: string | null;
};

export function StepScreen({ step, children, onBack, action, onSkip, note, busy, error }: Props) {
  // Android's back button goes to the previous step instead of leaving the app.
  useEffect(() => {
    if (!onBack) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => listener.remove();
  }, [onBack]);

  return (
    <Screen
      header={
        <Header
          onBack={onBack}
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
