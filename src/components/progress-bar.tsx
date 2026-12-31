import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** Always next to text with the same numbers, so screen readers skip it. */
export function ProgressBar({ value, total }: { value: number; total: number }) {
  const share = total > 0 ? Math.min(value / total, 1) : 0;
  return (
    <View style={styles.track} aria-hidden>
      <View style={[styles.fill, { width: `${share * 100}%` }, share === 1 && { backgroundColor: colors.success }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.border },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accentText },
});
