import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { usePhotoUrl } from '@/features/people/api';
import { colors, fonts } from '@/theme';

import { Icon } from './icon';
import { Txt } from './text';

// Picked by name, so one person keeps one colour.
const tints = ['#F3BC52', '#79B8FF', '#4FCB8D', '#FF9F7A', '#C9A6FF', '#7ED6DF'];
const tintOf = (name: string) => tints[[...name].reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) % 9973, 7) % tints.length];

type Props = { name?: string | null; path?: string | null; localUri?: string | null; size?: number };
export function Avatar({ name, path, localUri, size = 44 }: Props) {
  const signed = usePhotoUrl(localUri ? null : path);
  const uri = localUri ?? signed;
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.frame, shape]}>
      {uri ? (
        <Image source={{ uri }} style={shape} contentFit="cover" />
      ) : name?.trim() ? (
        <View style={[shape, styles.letter, { backgroundColor: tintOf(name) }]}><Txt maxFontSizeMultiplier={1} tone="ink" style={{ fontFamily: fonts.bold, fontSize: size * 0.42, lineHeight: size * 0.56 }}>{[...name.trim()][0]?.toUpperCase()}</Txt></View>
      ) : (
        <Icon name="account" size={size * 0.6} color={colors.muted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.raised },
  letter: { alignItems: 'center', justifyContent: 'center' },
});
