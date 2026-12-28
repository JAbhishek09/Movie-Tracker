import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, radius, space } from '@/theme';

import { noOutline } from './no-outline';
import { Txt } from './text';

const LENGTH = 6;

/** One real input sits over six boxes, so paste and autofill work normally. */
export function CodeInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.row}>
      {Array.from({ length: LENGTH }, (_, i) => (
        <View key={i} style={[styles.box, focused && i === Math.min(value.length, LENGTH - 1) && styles.active]}>
          <Txt variant="title">{value[i] ?? ''}</Txt>
        </View>
      ))}
      <TextInput
        ref={input}
        accessibilityLabel="6-digit code"
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
        caretHidden
        style={styles.input}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  box: {
    flex: 1, height: 58, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  active: { borderColor: colors.accent },
  input: { ...StyleSheet.absoluteFill, opacity: 0.01, color: 'transparent', ...noOutline },
});
