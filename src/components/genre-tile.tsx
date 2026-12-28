import { Pressable, StyleSheet, View } from 'react-native';

import type { Genre } from '@/features/onboarding/genres';
import { useLayout } from '@/lib/use-layout';
import { colors, radius } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

export function GenreTile({ genre, selected, onPress }: { genre: Genre; selected?: boolean; onPress: () => void }) {
  const picks = selected !== undefined;
  // Only Discover is full width; onboarding stays in its card.
  const wide = useLayout().wide && !picks;
  return (
    <Pressable
      accessibilityRole={picks ? 'checkbox' : 'button'}
      accessibilityState={picks ? { checked: selected } : undefined}
      accessibilityLabel={genre.label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, wide && styles.wide, selected && styles.selected, pressed && { opacity: 0.7 }]}>
      <Icon name={genre.icon} size={30} color={selected || !picks ? colors.accentText : colors.muted} />
      <Txt variant="small" center numberOfLines={1}>{genre.label}</Txt>
      {selected && <View style={styles.tick}><Icon name="check-circle" size={18} color={colors.accentText} /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '31.5%', minHeight: 92, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 6,
  },
  wide: { width: '13%' },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  tick: { position: 'absolute', top: 6, right: 6 },
});
