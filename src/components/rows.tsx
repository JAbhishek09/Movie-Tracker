import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme';

import { Badge } from './bell';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

/** A titled group of rows, as in Settings. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      {title && <Txt variant="heading">{title}</Txt>}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type RowProps = { icon: IconName; label: string; detail?: string; count?: number; onPress: () => void };
export function NavRow({ icon, label, detail, count = 0, onPress }: RowProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={count > 0 ? `${label}, ${count} waiting` : label} onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <Txt variant="label">{label}</Txt>
        {detail && <Txt variant="small" tone="muted" numberOfLines={1}>{detail}</Txt>}
      </View>
      <Badge count={count} />
      <Icon name="chevron-right" color={colors.muted} />
    </Pressable>
  );
}

type ChoiceProps = { label: string; detail?: string; on: boolean; onPress: () => void; role: 'switch' | 'radio'; disabled?: boolean };
export function ChoiceRow({ label, detail, on, onPress, role, disabled }: ChoiceProps) {
  const icon: IconName = role === 'switch' ? (on ? 'toggle-switch' : 'toggle-switch-off-outline') : on ? 'radiobox-marked' : 'radiobox-blank';
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} aria-checked={on} aria-disabled={Boolean(disabled)} disabled={disabled} onPress={onPress}
      style={[styles.row, disabled && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <Txt variant="label">{label}</Txt>
        {detail && <Txt variant="small" tone="muted">{detail}</Txt>}
      </View>
      <Icon name={icon} size={role === 'switch' ? 36 : 24} color={on ? colors.accentText : colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.lg },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
