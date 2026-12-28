import type { ErrorBoundaryProps } from 'expo-router';

import { CONTACT_EMAIL } from '@/lib/app';

import { Screen } from './screen';
import { Empty } from './state-view';
import { Txt } from './text';

/** Shown instead of a blank page when a screen fails to draw. */
export function Crash({ retry }: ErrorBoundaryProps) {
  return (
    <Screen layout="text">
      <Empty icon="alert-circle-outline" title="This page stopped working" body="Your data is safe. Try again, or close and reopen the app." action={{ label: 'Try Again', onPress: () => void retry() }} />
      <Txt variant="small" tone="muted" center>If it keeps happening, tell us at {CONTACT_EMAIL}.</Txt>
    </Screen>
  );
}
