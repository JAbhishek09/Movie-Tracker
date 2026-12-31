import { type ComponentRef, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme';

import { Txt } from './text';

type Option<T> = { value: T; label: string };
type ChipProps = { label: string; selected?: boolean; onPress: () => void; role?: 'button' | 'radio'; accessibilityLabel?: string };

export function Chip({ label, selected, onPress, role = 'button', accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      aria-checked={role === 'radio' ? Boolean(selected) : undefined}
      aria-selected={role === 'radio' ? undefined : Boolean(selected)}
      onPress={onPress}
      hitSlop={4}
      style={[styles.chip, selected && styles.selected]}>
      <Txt variant="small" tone={selected ? 'ink' : 'text'} style={styles.text}>{label}</Txt>
    </Pressable>
  );
}

type RowProps<T> = { options: Option<T>[]; value: T; onChange: (value: T) => void; label: string; wrap?: boolean };
export function ChipRow<T extends string | number | undefined>({ options, value, onChange, label, wrap }: RowProps<T>) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<string, number>());
  // Keeps the chosen chip in view, for example season 9, or a tab opened from a link.
  const reveal = (key: string, animated: boolean) => {
    const x = places.current.get(key);
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 60), animated });
  };
  useEffect(() => reveal(String(value), true), [value]);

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
      ref={scroller}
      horizontal
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={styles.row}>
      {chips.map((chip, i) => {
        const key = String(options[i]?.value);
        return (
          <View key={key} onLayout={(event) => {
            const first = !places.current.has(key);
            places.current.set(key, event.nativeEvent.layout.x);
            if (first && key === String(value)) reveal(key, false);
          }}>
            {chip}
          </View>
        );
      })}
    </ScrollView>
  );
}

/** For two to four short choices that fit side by side. */
export function Segments<T extends string>({ options, value, onChange, label }: Omit<RowProps<T>, 'wrap'>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segments}>
      {options.map((option) => (
        <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} aria-checked={option.value === value} onPress={() => onChange(option.value)}
          style={[styles.segment, option.value === value && styles.segmentOn]}>
          <Txt variant="small" tone={option.value === value ? 'text' : 'muted'} numberOfLines={1} style={styles.text}>{option.label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.fill,
  },
  selected: { backgroundColor: colors.cream },
  text: { fontFamily: fonts.semibold, fontSize: 14 },
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.35)' },
  segment: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm + 2, paddingHorizontal: 4 },
  segmentOn: { backgroundColor: 'rgba(255,255,255,0.16)' },
  row: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
