import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { sendResetCode } from '@/features/auth/api';
import { isEmail } from '@/features/auth/validation';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const { busy, error, run } = useAction(authMessage);
  const submit = () =>
    run(async () => {
      await sendResetCode(email);
      router.push({ pathname: '/auth/verify', params: { email: email.trim(), purpose: 'reset' } });
    });
  return (
    <Screen header={<Header onBack={goBack} />}>
      <Brand />
      <Txt variant="hero" center>Forgot password?</Txt>
      <Txt center tone="muted">Enter your email. If it has an account, we will send a 6-digit code.</Txt>
      <Field label="Email" placeholder="you@example.com" icon="email-outline" keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" autoCorrect={false} value={email} onChangeText={setEmail} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Button label="Send Code" disabled={!isEmail(email)} busy={busy} onPress={() => void submit()} />
    </Screen>
  );
}
