import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

export function Brand({ large }: { large?: boolean }) {
  const size = large ? 46 : 22;
  const text = { fontFamily: fonts.bold, fontSize: size, lineHeight: size * 1.05 };
  return (
    <View accessible accessibilityLabel="Movie Tracker" style={large ? styles.large : styles.small}>
      <View style={[styles.mark, large && styles.markLarge]}>
        <Icon name="movie-open-play-outline" size={large ? 52 : 26} color={large ? colors.text : colors.accentText} />
      </View>
      <View style={large && { alignItems: 'center' }}>
        <Txt style={text}>MOVIE</Txt>
        <Txt style={text} tone="accentText">TRACKER</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  small: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 10 },
  large: { alignItems: 'center', gap: 18 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markLarge: { width: 96, height: 96, borderRadius: 24, backgroundColor: colors.accent },
});
