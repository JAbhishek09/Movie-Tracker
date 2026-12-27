import { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';

import { isAdult, toBirthDate } from '@/features/auth/validation';
import { space } from '@/theme';

import { Button } from './button';
import { Field } from './field';
import { Empty } from './state-view';
import { Txt } from './text';

type Props = { onAdult: (birthDate: string) => void; onUnderAge?: (birthDate: string) => void; busy?: boolean; error?: string | null };

export function AgeForm({ onAdult, onUnderAge, busy, error }: Props) {
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [tooYoung, setTooYoung] = useState(false);
  const monthInput = useRef<ComponentRef<typeof TextInput>>(null);
  const yearInput = useRef<ComponentRef<typeof TextInput>>(null);

  if (tooYoung) {
    return (
      <Empty
        icon="account-lock-outline"
        title="You need to be 18"
        body="Movie Tracker is only for people aged 18 or older. We have not saved your date of birth."
      />
    );
  }

  const submit = () => {
    const birthDate = toBirthDate(day, month, year);
    if (!birthDate) return setProblem('Enter a real date, for example 24 08 1999.');
    setProblem(null);
    if (isAdult(birthDate)) return onAdult(birthDate);
    setTooYoung(true);
    onUnderAge?.(birthDate);
  };
  const digits = (text: string) => text.replace(/\D/g, '');

  return (
    <View style={{ gap: space.lg }}>
      <Txt variant="hero" center>When were you <Txt variant="hero" tone="accentText">born?</Txt></Txt>
      <Txt center tone="muted">Movie Tracker is for people aged 18 or older. We check your date of birth but do not keep it.</Txt>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Day" placeholder="DD" keyboardType="number-pad" maxLength={2} value={day}
            onChangeText={(text) => { setDay(digits(text)); if (digits(text).length === 2) monthInput.current?.focus(); }} />
        </View>
        <View style={{ flex: 1 }}>
          <Field ref={monthInput} label="Month" placeholder="MM" keyboardType="number-pad" maxLength={2} value={month}
            onChangeText={(text) => { setMonth(digits(text)); if (digits(text).length === 2) yearInput.current?.focus(); }} />
        </View>
        <View style={{ flex: 1.4 }}>
          <Field ref={yearInput} label="Year" placeholder="YYYY" keyboardType="number-pad" maxLength={4} value={year}
            onChangeText={(text) => setYear(digits(text))} onSubmitEditing={submit} />
        </View>
      </View>
      {(problem ?? error) && <Txt variant="small" tone="accentText" center>{problem ?? error}</Txt>}
      <Button label="Continue" disabled={!day || !month || year.length < 4} busy={busy} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space.md } });
