import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Progress } from '@/components/progress';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { ONBOARDING_STEPS } from '@/features/onboarding/steps';
import { colors, radius, space } from '@/theme';

const points: { icon: IconName; title: string; body: string }[] = [
  { icon: 'send-outline', title: 'Recommend', body: 'Tell friends about movies they should not miss.' },
  { icon: 'bookmark-check-outline', title: 'Track', body: 'Remember everything you have watched and loved.' },
  { icon: 'compass-outline', title: 'Discover', body: 'Find movies through people whose taste you trust.' },
];

export default function Value() {
  return (
    <Screen
      header={<Header onBack={goBack} center={<Progress step={1} total={ONBOARDING_STEPS} />} />}
      footer={<Button label="That’s exactly what I need" onPress={() => router.push('/auth/age')} />}>
      <Txt variant="hero" center>Why <Txt variant="hero" tone="accentText">Movie Tracker?</Txt></Txt>
      <Txt center tone="muted">Everything you need to track, recommend and discover movies that matter.</Txt>
      {points.map((point) => (
        <View key={point.title} style={styles.card}>
          <View style={styles.icon}><Icon name={point.icon} size={28} color={colors.accentText} /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="heading">{point.title}</Txt>
            <Txt tone="muted">{point.body}</Txt>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: space.lg, alignItems: 'center', padding: space.lg, minHeight: 116, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  icon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentDim },
});
