import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { imageUrl } from './titles';

/** Lets a poster colour the page around it. A small, blurred copy, so it costs almost nothing. */
export function Ambient({ path, height = 620 }: { path: string | null; height?: number }) {
  return (
    <View style={[styles.box, { height }]} pointerEvents="none" aria-hidden>
      {path && <Image source={{ uri: imageUrl(path, 'w92') }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={22} transition={400} accessible={false} />}
      <LinearGradient colors={['rgba(14,12,18,0.45)', 'rgba(14,12,18,0.62)', colors.background]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
