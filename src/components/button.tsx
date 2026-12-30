import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { colors, radius, space } from '@/theme';

import { Icon, type IconName } from './icon';
import { Txt } from './text';

type Props = {
  label: string;
  /** Says which one, when the same button repeats in a list. */
  about?: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'white' | 'link';
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
};

export function Button({ label, about, onPress, kind = 'primary', icon, disabled, busy }: Props) {
  const off = disabled || busy;
  const color = kind === 'white' ? '#16181C' : kind === 'link' ? colors.accentText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={about ? `${label}, ${about}` : label}
      aria-disabled={Boolean(off)}
      aria-busy={Boolean(busy)}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[kind], off && styles.off, pressed && styles.pressed]}>
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon && <Icon name={icon} size={20} color={color} />}
          <Txt variant="label" style={{ color }}>{label}</Txt>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.sm,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
  },
  primary: { backgroundColor: colors.accent },
  outline: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  white: { backgroundColor: colors.white },
  link: { minHeight: 44 },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
});
