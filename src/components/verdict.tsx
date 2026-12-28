import { Pressable, StyleSheet, View } from 'react-native';

import { type Verdict, verdictInfo, verdicts } from '@/features/library/types';
import { colors, radius, space } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

export function VerdictBadge({ value }: { value: Verdict }) {
  const info = verdictInfo(value);
  return (
    <View style={styles.badge}>
      <Icon name={info.icon} size={15} color={info.color} />
      <Txt variant="small" style={{ color: info.color }}>{info.label}</Txt>
    </View>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <View accessible accessibilityLabel={`${value} of 5 stars`} style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name={n <= value ? 'star' : 'star-outline'} size={15} color={n <= value ? colors.accentText : colors.muted} />
      ))}
    </View>
  );
}

export function VerdictPicker({ value, onChange }: { value: Verdict | null; onChange: (value: Verdict) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Your verdict" style={styles.grid}>
      {verdicts.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(option.value)}
            style={[styles.option, on && { borderColor: option.color, backgroundColor: colors.background }]}>
            <Icon name={option.icon} color={on ? option.color : colors.muted} />
            <Txt variant="label" tone={on ? 'text' : 'muted'}>{option.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StarPicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Stars" style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityLabel={n === 1 ? '1 star' : `${n} stars`}
          accessibilityState={{ checked: value === n }}
          // Tapping the same star again clears it.
          onPress={() => onChange(value === n ? null : n)}
          style={styles.star}>
          <Icon name={value !== null && n <= value ? 'star' : 'star-outline'} size={32} color={value !== null && n <= value ? colors.accentText : colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

/** Shares of each verdict, with counts, so color is never the only clue. */
export function VerdictBar({ counts }: { counts: Record<Verdict, number> }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.bar} accessible={false}>
        {verdicts.map((v) => counts[v.value] > 0 && <View key={v.value} style={{ flex: counts[v.value], backgroundColor: v.color }} />)}
      </View>
      <View style={styles.legend}>
        {verdicts.map((v) => (
          <View key={v.value} accessible accessibilityLabel={`${v.label}: ${counts[v.value]}`} style={styles.badge}>
            <Icon name={v.icon} size={15} color={v.color} />
            <Txt variant="small" tone="muted">{v.label} {counts[v.value]}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    flexGrow: 1, flexBasis: '47%', minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  stars: { flexDirection: 'row', justifyContent: 'center' },
  star: { width: 50, height: 48, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 8, flexDirection: 'row', gap: 2, borderRadius: 4, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4 },
});
