import { type ComponentRef, type ReactNode, type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme';

import { Icon, IconButton, type IconName } from './icon';
import { noOutline } from './no-outline';
import { Txt } from './text';

type Props = TextInputProps & {
  label: string;
  icon?: IconName;
  password?: boolean;
  error?: string | null;
  hint?: ReactNode;
  hideLabel?: boolean;
  onClear?: () => void;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function Field({ label, icon, password, error, hint, hideLabel, onClear, ref, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.wrap}>
      {!hideLabel && <Txt variant="small" tone="muted">{label}</Txt>}
      <View style={[styles.box, input.multiline && styles.tall, focused && styles.focused, Boolean(error) && styles.bad]}>
        {icon && <Icon name={icon} size={20} color={colors.muted} />}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accentText}
          keyboardAppearance="dark"
          maxFontSizeMultiplier={1.6}
          {...input}
          secureTextEntry={password && !shown}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
          style={[styles.input, input.multiline && styles.inputTall]}
        />
        {password && (
          <IconButton
            name={shown ? 'eye-off-outline' : 'eye-outline'}
            label={shown ? 'Hide password' : 'Show password'}
            color={colors.muted}
            onPress={() => setShown(!shown)}
          />
        )}
        {onClear && Boolean(input.value) && (
          <IconButton name="close-circle" label="Clear" color={colors.muted} onPress={onClear} />
        )}
      </View>
      {error ? (
        <Txt variant="small" tone="accentText" accessibilityLiveRegion="polite">{error}</Txt>
      ) : (
        hint
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    minHeight: 54, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.raised,
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 14, paddingRight: 4,
  },
  tall: { alignItems: 'flex-start', minHeight: 104 },
  focused: { borderColor: colors.cream },
  bad: { borderColor: colors.accentText },
  inputTall: { minHeight: 100, textAlignVertical: 'top' },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.regular, fontSize: 16, paddingVertical: 12, ...noOutline },
});
