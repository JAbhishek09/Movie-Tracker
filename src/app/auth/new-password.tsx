import { router } from 'expo-router';
import { useState } from 'react';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { PasswordRules } from '@/components/password-rules';
import { Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { Txt } from '@/components/text';
import { finishReset, logOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { isStrongPassword } from '@/features/auth/validation';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

export default function NewPassword() {
  const { setRecovering } = useSession();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction(authMessage);

  const submit = () => run(async () => { await finishReset(password); setDone(true); });
  const leave = async () => {
    await logOut();
    setRecovering(false);
    router.replace('/auth/log-in');
  };

  if (done) {
    return (
      <Screen footer={<Button label="Log In" onPress={() => void leave()} />}>
        <Empty icon="check-circle-outline" title="Password changed" body="Log in with your new password. You have been logged out on all devices." />
      </Screen>
    );
  }
  return (
    <Screen header={<Header onBack={() => void leave()} />}>
      <Brand />
      <Txt variant="hero" center>Create a new password</Txt>
      <Txt center tone="muted">It must be different from your old one.</Txt>
      <Field label="New password" icon="lock-outline" password autoCapitalize="none" autoComplete="new-password" value={password} onChangeText={setPassword} />
      <PasswordRules value={password} />
      <Field label="Confirm password" icon="lock-outline" password autoCapitalize="none" autoComplete="new-password" value={again} onChangeText={setAgain}
        error={again.length >= password.length && again !== password ? 'The passwords do not match.' : null} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Button label="Save Password" disabled={!isStrongPassword(password) || again !== password} busy={busy} onPress={() => void submit()} />
    </Screen>
  );
}
