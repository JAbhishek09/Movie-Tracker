import { StyleSheet, View } from 'react-native';

import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { kindLabel, reasonLabel, useMyReports } from '@/features/safety/api';
import { joinFacts, longDate } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

export default function MyReports() {
  const reports = useMyReports();
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="My reports" />}>
      {reports.isPending ? <Loading /> : !reports.data ? <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
        : reports.data.length === 0 ? <Empty icon="flag-outline" title="No reports" body="Tap the flag on a review, comment, list or profile to report it." /> : (
          <>
            {reports.data.map((r) => (
              <View key={r.id} style={styles.card}>
                <Txt variant="label">{joinFacts([kindLabel[r.kind], r.name, r.about])}</Txt>
                <Txt variant="small" tone="muted">{joinFacts([reasonLabel(r.reason), longDate(r.createdAt)])}</Txt>
                <Txt variant="small" tone={r.status === 'open' ? 'accentText' : 'success'}>{r.status === 'open' ? 'Under review' : 'Closed. Thank you for telling us'}</Txt>
              </View>
            ))}
            <Txt variant="small" tone="muted">We do not share what was decided. Closed reports disappear after 90 days.</Txt>
          </>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
