import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { usePhotoUrl } from '@/features/people/api';
import { colors } from '@/theme';

import { Icon } from './icon';

type Props = { path?: string | null; localUri?: string | null; size?: number };
export function Avatar({ path, localUri, size = 44 }: Props) {
  const signed = usePhotoUrl(localUri ? null : path);
  const uri = localUri ?? signed;
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.frame, shape]}>
      {uri ? (
        <Image source={{ uri }} style={shape} contentFit="cover" />
      ) : (
        <Icon name="account" size={size * 0.6} color={colors.muted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border },
});
