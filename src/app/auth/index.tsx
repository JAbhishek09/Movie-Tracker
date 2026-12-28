import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { useLayout } from '@/lib/use-layout';
import { colors, space } from '@/theme';

export default function Splash() {
  const { wide } = useLayout();
  return (
    <Screen
      footer={
        <>
          <Button label="Get Started" icon="movie-open-outline" onPress={() => router.push('/auth/value')} />
          <Button kind="outline" label="Log In" onPress={() => router.push('/auth/log-in')} />
          <Button kind="link" label="Skip intro" onPress={() => router.push('/auth/age')} />
        </>
      }>
      {!wide && <LinearGradient colors={[colors.accentDim, colors.background]} style={styles.glow} pointerEvents="none" />}
      <View style={styles.center}>
        <Brand large />
        <Txt center tone="muted" style={styles.tagline}>
          {'Movies worth recommending.\nMovies worth remembering.'}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 340 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, minHeight: 360 },
  tagline: { fontSize: 17, lineHeight: 26 },
});
