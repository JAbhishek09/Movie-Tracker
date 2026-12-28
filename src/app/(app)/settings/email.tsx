import { useState } from 'react';

import { Button } from '@/components/button';
import { CodeInput } from '@/components/code-input';
import { Field } from '@/components/field';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { confirmEmailCode, startEmailChange } from '@/features/account/api';
import { useSession } from '@/features/auth/session';
import { isEmail } from '@/features/auth/validation';
import { currentPasswordMessage } from '@/lib/errors';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';

/** Asks for the password, then a code from the old address and one from the new. */
export default function ChangeEmail() {
  const now = useSession().session?.user.email ?? '';
  // Kept, because the login itself changes as soon as both codes are in.
  const [old] = useState(now);
  const [next, setNext] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'form' | 'old' | 'new'>('form');
  const { busy, error, run, setError } = useAction(currentPasswordMessage);
  const toast = useToast();
  const wanted = next.trim().toLowerCase();

  const start = () => void run(async () => { await startEmailChange(old, password, wanted); setCode(''); setStep('old'); });
  const check = () => void run(async () => {
    try {
      await confirmEmailCode(step === 'old' ? old : wanted, code);
    } finally {
      setCode('');
    }
    if (step === 'old') return setStep('new');
    toast('Email changed');
    goBack();
  });

  if (step === 'form') {
    return (
      <Screen layout="text" header={<Header onBack={goBack} title="Email" />}>
        <Txt tone="muted">You log in with {old}. Only you can see it.</Txt>
        <Field label="New email" icon="email-outline" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} value={next} onChangeText={setNext} />
        <Field label="Your password" icon="lock-outline" password autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={setPassword} />
        <Txt variant="small" tone="muted">We send a 6-digit code to your old email and another to the new one, so nobody else can change it.</Txt>
        {error && <Txt variant="small" tone="accentText">{error}</Txt>}
        <Button label="Send codes" busy={busy} disabled={!isEmail(next) || wanted === old || !password} onPress={start} />
      </Screen>
    );
  }
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={step === 'old' ? 'Code 1 of 2' : 'Code 2 of 2'} />}>
      <Txt>Enter the code we sent to <Txt variant="label">{step === 'old' ? old : wanted}</Txt>.</Txt>
      <CodeInput key={step} value={code} onChange={(value) => { setCode(value); if (error) setError(null); }} />
      {error && <Txt variant="small" tone="accentText">{error}</Txt>}
      <Txt variant="small" tone="muted">It lasts 10 minutes. Check your spam folder too. Your email stays the same until both codes are in.</Txt>
      <Button label="Continue" busy={busy} disabled={code.length < 6} onPress={check} />
      <Button kind="link" label="Start again" disabled={busy} onPress={() => { setError(null); setStep('form'); }} />
    </Screen>
  );
}
