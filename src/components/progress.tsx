import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme';

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      style={styles.row}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.bar, i < step && styles.done]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: space.sm },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border },
  done: { backgroundColor: colors.accent },
});
