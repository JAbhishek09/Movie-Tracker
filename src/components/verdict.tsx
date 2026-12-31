import { Pressable, StyleSheet, View } from 'react-native';

import { type Verdict, verdictInfo, verdicts } from '@/features/library/types';
import { colors, fonts, radius, space } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

type StampProps = { value: Verdict; size?: number; tilt?: number; solid?: boolean };
/** A verdict, pressed on like a rubber stamp. `solid` keeps it readable on top of a poster. */
export function Stamp({ value, size = 15, tilt = -4, solid }: StampProps) {
  const info = verdictInfo(value);
  return (
    <View style={{
      alignSelf: 'flex-start', transform: [{ rotate: `${tilt}deg` }], borderWidth: Math.max(1.5, size * 0.12), borderColor: info.color, borderRadius: size * 0.34,
      paddingHorizontal: size * 0.5, paddingVertical: size * 0.14, backgroundColor: solid ? 'rgba(14,12,18,0.86)' : 'transparent',
    }}>
      <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.22, letterSpacing: 0.3, textTransform: 'uppercase', color: info.color }}>{info.label}</Txt>
    </View>
  );
}
export const VerdictBadge = ({ value }: { value: Verdict }) => <Stamp value={value} size={14} tilt={-3} />;

export function Stars({ value }: { value: number }) {
  return (
    <View accessible accessibilityLabel={`${value} of 5 stars`} style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name={n <= value ? 'star' : 'star-outline'} size={15} color={n <= value ? colors.star : colors.muted} />
      ))}
    </View>
  );
}

const tilts: Record<Verdict, number> = { must_watch: -5, worth_it: 4, one_time: 3, skip: -4 };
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
            aria-checked={on}
            onPress={() => onChange(option.value)}
            style={[styles.option, on && styles.optionOn]}>
            <View style={{ alignSelf: 'center' }}><Stamp value={option.value} size={24} tilt={tilts[option.value]} /></View>
            <Txt variant="small" tone={on ? 'text' : 'muted'}>{option.meaning}</Txt>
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
          aria-checked={value === n}
          // Tapping the same star again clears it.
          onPress={() => onChange(value === n ? null : n)}
          style={styles.star}>
          <Icon name={value !== null && n <= value ? 'star' : 'star-outline'} size={32} color={value !== null && n <= value ? colors.star : colors.muted} />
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
  option: { flexGrow: 1, flexBasis: '47%', minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: space.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.05)' },
  optionOn: { backgroundColor: 'rgba(255,255,255,0.18)' },
  stars: { flexDirection: 'row', justifyContent: 'center' },
  star: { width: 50, height: 48, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 12, flexDirection: 'row', gap: 3, borderRadius: 6, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4 },
});
