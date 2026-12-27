import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { CodeInput } from '@/components/code-input';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { resendSignUpCode, sendResetCode, verifyCode } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { maskEmail } from '@/features/auth/validation';
import { authMessage } from '@/lib/errors';
import { useAction } from '@/lib/use-action';

const MAX_TRIES = 5;
const RESEND_SECONDS = 30;

export default function Verify() {
  const { email = '', purpose } = useLocalSearchParams<{ email: string; purpose: 'sign-up' | 'reset' }>();
  const reset = purpose === 'reset';
  const { setRecovering } = useSession();
  const [code, setCode] = useState('');
  const [tries, setTries] = useState(0);
  const [wait, setWait] = useState(RESEND_SECONDS);
  const { busy, error, setError, run } = useAction(authMessage);
  const locked = tries >= MAX_TRIES;

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = () =>
    run(async () => {
      // Set first: a correct reset code logs in, which would otherwise open the app.
      if (reset) setRecovering(true);
      try {
        await verifyCode(email, code, reset ? 'recovery' : 'email');
      } catch (problem) {
        if (reset) setRecovering(false);
        if ((problem as { code?: string }).code === 'otp_expired') setTries(tries + 1);
        setCode('');
        throw problem;
      }
      if (reset) router.replace('/auth/new-password');
    });

  const resend = () =>
    run(async () => {
      await (reset ? sendResetCode(email) : resendSignUpCode(email));
      setTries(0);
      setCode('');
      setWait(RESEND_SECONDS);
    });

  return (
    <Screen header={<Header onBack={goBack} />}>
      <Brand />
      <Txt variant="hero" center>Enter your code</Txt>
      <Txt center tone="muted">
        {`If ${maskEmail(email)} can be used, a 6-digit code is on its way. It lasts 10 minutes. Check your spam folder too.`}
      </Txt>
      <CodeInput value={code} onChange={(next) => { setCode(next); if (error) setError(null); }} />
      {(locked || error) && (
        <Txt variant="small" tone="accentText" center>
          {locked ? 'Too many wrong codes. Ask for a new one.' : error}
        </Txt>
      )}
      <Button label="Verify Code" disabled={code.length < 6 || locked} busy={busy} onPress={() => void submit()} />
      <Button
        kind="link"
        label={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        disabled={wait > 0 || busy}
        onPress={() => void resend()}
      />
      {!reset && <Button kind="link" label="Already have an account? Log In" onPress={() => router.replace('/auth/log-in')} />}
    </Screen>
  );
}
