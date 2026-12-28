import { Link, Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { GoogleButton } from '@/components/google-button';
import { PasswordRules } from '@/components/password-rules';
import { Progress } from '@/components/progress';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { signUp } from '@/features/auth/api';
import { pendingBirthDate } from '@/features/auth/pending';
import { isEmail, isStrongPassword } from '@/features/auth/validation';
import { ONBOARDING_STEPS } from '@/features/onboarding/steps';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors } from '@/theme';

export default function SignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(authMessage);
  if (!pendingBirthDate.get()) return <Redirect href="/auth/age" />;

  const ready = isEmail(email) && isStrongPassword(password);
  const submit = () =>
    run(async () => {
      const needsCode = await signUp(email, password);
      if (needsCode) router.push({ pathname: '/auth/verify', params: { email: email.trim(), purpose: 'sign-up' } });
    });

  return (
    <Screen header={<Header onBack={goBack} center={<Progress step={3} total={ONBOARDING_STEPS} />} />}>
      <Txt variant="hero">Create your <Txt variant="hero" tone="accentText">account</Txt></Txt>
      <GoogleButton />
      <Field label="Email" placeholder="you@example.com" icon="email-outline" keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" autoCorrect={false} value={email} onChangeText={setEmail} />
      <Field label="Password" placeholder="Choose a password" icon="lock-outline" password autoCapitalize="none"
        autoComplete="new-password" value={password} onChangeText={setPassword} />
      <PasswordRules value={password} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Txt variant="small" tone="muted">
        By creating an account you agree to the <Link href="/terms" style={styles.link}>Terms of Use</Link> and the <Link href="/privacy" style={styles.link}>Privacy Policy</Link>.
      </Txt>
      <Button label="Create Account" disabled={!ready} busy={busy} onPress={() => void submit()} />
      <Button kind="link" label="Already have an account? Log In" onPress={() => router.replace('/auth/log-in')} />
    </Screen>
  );
}

const styles = StyleSheet.create({ link: { color: colors.accentText, textDecorationLine: 'underline' } });
