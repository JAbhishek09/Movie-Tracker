import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme';

import { Txt } from './text';

type Option<T> = { value: T; label: string };
type ChipProps = { label: string; selected?: boolean; onPress: () => void; role?: 'button' | 'radio' };

export function Chip({ label, selected, onPress, role = 'button' }: ChipProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: Boolean(selected) } : { selected: Boolean(selected) }}
      onPress={onPress}
      hitSlop={4}
      style={[styles.chip, selected && styles.selected]}>
      <Txt variant="small" tone={selected ? 'text' : 'muted'}>{label}</Txt>
    </Pressable>
  );
}

type RowProps<T> = { options: Option<T>[]; value: T; onChange: (value: T) => void; label: string; wrap?: boolean };
export function ChipRow<T extends string | number | undefined>({ options, value, onChange, label, wrap }: RowProps<T>) {
  const chips = options.map((option) => (
    <Chip
      key={String(option.value)}
      role="radio"
      label={option.label}
      selected={option.value === value}
      onPress={() => onChange(option.value)}
    />
  ));
  if (wrap) return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={styles.row}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 38, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  row: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
