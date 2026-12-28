import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/components/brand';
import { Icon, type IconName } from '@/components/icon';
import { ErrorState, Loading } from '@/components/state-view';
import { StepScreen } from '@/components/step-screen';
import { Txt } from '@/components/text';
import { loadSummary } from '@/features/onboarding/api';
import { useStep } from '@/features/onboarding/use-step';
import { plural } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

export default function SummaryStep() {
  const { busy, error, go, back } = useStep('done');
  const summary = useQuery({ queryKey: ['summary'], queryFn: loadSummary, staleTime: 0 });
  const row = (icon: IconName, text: string) => (
    <View style={styles.row}><Icon name={icon} color={colors.accentText} /><Txt>{text}</Txt></View>
  );
  return (
    <StepScreen step={8} onBack={() => back('people')} busy={busy} error={error}
      action={{ label: 'Enter Movie Tracker', onPress: () => void go() }}>
      <View style={styles.center}>
        <Brand large />
        <Txt variant="hero" center>Your movie world <Txt variant="hero" tone="accentText">is ready.</Txt></Txt>
      </View>
      {summary.isPending ? <Loading /> : summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <View style={styles.card}>
          <Txt variant="heading">Your setup</Txt>
          {row('movie-roll', `${plural(summary.data.genres, 'genre')} selected`)}
          {row('heart-outline', `${plural(summary.data.titles, 'title')} in Favorites`)}
          {row('account-group-outline', plural(summary.data.people, 'person added', 'people added'))}
        </View>
      )}
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.xl, paddingVertical: space.xl },
  card: { gap: space.lg, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
