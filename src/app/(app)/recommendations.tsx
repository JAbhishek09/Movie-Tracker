import { router, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import type { IconName } from '@/components/icon';
import { RecommendationCard } from '@/components/recommendations';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { useRecommendations, useSocialActions } from '@/features/social/api';
import type { RecommendationStatus } from '@/features/social/types';
import { PAGE, useLayout } from '@/lib/use-layout';

const empties: Record<RecommendationStatus, { icon: IconName; title: string; body: string }> = {
  inbox: { icon: 'inbox-outline', title: 'Your inbox is empty', body: 'When a friend recommends something, it lands here.' },
  accepted: { icon: 'bookmark-outline', title: 'Nothing accepted yet', body: 'Recommendations you add to your watchlist move here.' },
  watched: { icon: 'check-circle-outline', title: 'Nothing watched yet', body: 'Recommendations you have watched move here.' },
  dismissed: { icon: 'close-circle-outline', title: 'Nothing dismissed', body: 'You can bring back anything you dismiss.' },
};
const names = { inbox: 'Inbox', accepted: 'Accepted', watched: 'Watched', dismissed: 'Dismissed' } as const;

export default function Recommendations() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = (params.tab && params.tab in names ? params.tab : 'inbox') as RecommendationStatus;
  const all = useRecommendations();
  const { readRecommendations } = useSocialActions();
  const columns = useLayout().wide ? 2 : 1;
  const count = all.data?.filter((r) => r.status === 'inbox').length ?? 0;
  const items = all.data?.filter((r) => r.status === tab) ?? [];
  const unread = tab === 'inbox' && items.some((r) => !r.readAt);
  return (
    <Screen layout="page" scroll={false} header={<Header onBack={goBack} title="Recommendations" subtitle="From friends you trust" />}>
      <View style={styles.tabs}>
        <ChipRow<RecommendationStatus> label="Recommendations" value={tab} onChange={(next) => router.setParams({ tab: next })}
          options={(Object.keys(names) as RecommendationStatus[]).map((value) => ({ value, label: value === 'inbox' && count > 0 ? `Inbox (${count})` : names[value] }))} />
      </View>
      {all.isPending ? <Loading /> : !all.data ? <ErrorState error={all.error} onRetry={() => void all.refetch()} /> : (
        <FlatList
          key={columns}
          data={items}
          numColumns={columns}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <View style={{ width: `${100 / columns}%`, padding: 6 }}><RecommendationCard item={item} /></View>}
          ListHeaderComponent={unread ? <View style={{ alignItems: 'flex-end' }}><Button kind="link" label="Mark all as read" onPress={() => void readRecommendations()} /></View> : undefined}
          ListEmptyComponent={<Empty {...empties[tab]} action={tab === 'inbox' ? { label: 'Find friends', onPress: () => router.push('/friends') } : undefined} />}
          contentContainerStyle={styles.page}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { width: '100%', maxWidth: PAGE, alignSelf: 'center' },
  page: { width: '100%', maxWidth: PAGE, alignSelf: 'center', padding: 10, paddingBottom: 60, flexGrow: 1 },
});
