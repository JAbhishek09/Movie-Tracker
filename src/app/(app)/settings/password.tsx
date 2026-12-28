import { useState } from 'react';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { PasswordRules } from '@/components/password-rules';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { changePassword } from '@/features/account/api';
import { useSession } from '@/features/auth/session';
import { isStrongPassword } from '@/features/auth/validation';
import { currentPasswordMessage } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';

export default function ChangePassword() {
  const email = useSession().session?.user.email ?? '';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const { busy, error, run } = useAction(currentPasswordMessage);
  const toast = useToast();
  const save = () => void run(async () => {
    await changePassword(email, current, next);
    toast('Password changed. Other devices are logged out');
    goBack();
  });
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Change password" />}>
      <Field label="Current password" icon="lock-outline" password autoCapitalize="none" autoComplete="current-password" value={current} onChangeText={setCurrent} />
      <Field label="New password" icon="lock-outline" password autoCapitalize="none" autoComplete="new-password" value={next} onChangeText={setNext} />
      <PasswordRules value={next} />
      <Field label="New password again" icon="lock-outline" password autoCapitalize="none" autoComplete="new-password" value={again} onChangeText={setAgain}
        error={again.length >= next.length && again !== next ? 'The passwords do not match.' : null} />
      <Txt variant="small" tone="muted">Your other phones and browsers will be logged out.</Txt>
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Button label="Save Password" busy={busy} disabled={!current || !isStrongPassword(next) || again !== next} onPress={save} />
    </Screen>
  );
}
