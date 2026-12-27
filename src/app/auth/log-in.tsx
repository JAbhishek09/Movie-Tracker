import { router } from 'expo-router';
import { useState } from 'react';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { GoogleButton } from '@/components/google-button';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { logIn, resendSignUpCode } from '@/features/auth/api';
import { env } from '@/lib/env';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

export default function LogIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(authMessage);

  const submit = () =>
    run(async () => {
      try {
        await logIn(email, password);
      } catch (problem) {
        if ((problem as { code?: string }).code !== 'email_not_confirmed') throw problem;
        await resendSignUpCode(email);
        router.push({ pathname: '/auth/verify', params: { email: email.trim(), purpose: 'sign-up' } });
      }
    });

  return (
    <Screen header={<Header onBack={goBack} />}>
      <Brand />
      <Txt variant="hero" center>Welcome back</Txt>
      <Txt center tone="muted">Log in to continue your movie journey.</Txt>
      <GoogleButton />
      <Field label="Email" placeholder="you@example.com" icon="email-outline" keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" autoCorrect={false} value={email} onChangeText={setEmail} />
      <Field label="Password" placeholder="Enter your password" icon="lock-outline" password autoCapitalize="none"
        autoComplete="current-password" value={password} onChangeText={setPassword} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Button label="Log In" disabled={!email.trim() || !password} busy={busy} onPress={() => void submit()} />
      {env.emailCodes && (
        <Button kind="link" label="Forgot password?" onPress={() => router.push({ pathname: '/auth/forgot', params: { email: email.trim() } })} />
      )}
      <Button kind="link" label="New here? Sign Up" onPress={() => router.replace('/auth/age')} />
    </Screen>
  );
}
