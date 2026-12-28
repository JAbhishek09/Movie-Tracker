import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { AppPersonRow, PeopleCard } from '@/components/person-rows';
import { ReasonTags, RecommendationButtons } from '@/components/recommendations';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Poster, Score } from '@/components/titles';
import { useSheet } from '@/features/library/sheets';
import { ReportButton } from '@/features/safety/report';
import { useRecommendations, useSocialActions } from '@/features/social/api';
import { firstName, type Recommendation, sendersOf } from '@/features/social/types';
import { joinFacts, timeAgo } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

export default function RecommendationScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const all = useRecommendations();
  const item = all.data?.find((r) => r.id === id);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Recommendation" />}>
      {all.isPending ? <Loading /> : item ? <Body key={id} item={item} others={sendersOf(all.data ?? [], item.title.id).filter((r) => r.sender.id !== item.sender.id)} />
        : all.data ? <Empty icon="email-off-outline" title="Not found" body="This recommendation is no longer here." />
          : <ErrorState error={all.error} onRetry={() => void all.refetch()} />}
    </Screen>
  );
}

function Body({ item, others }: { item: Recommendation; others: Recommendation[] }) {
  const open = useSheet();
  const { readRecommendations } = useSocialActions();
  const { title, sender } = item;
  const unread = !item.readAt;
  useEffect(() => {
    if (unread) void readRecommendations(item.id);
    // Only when it opens, or after another copy of the list brings it back unread.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, unread]);
  return (
    <>
      <AppPersonRow person={sender} detail={`Recommended ${timeAgo(item.createdAt)}`} />
      <View style={styles.top}>
        <Poster path={title.posterPath} name={title.name} width={132} />
        <View style={{ flex: 1, gap: 6 }}>
          <Txt variant="small" tone="muted">{firstName(sender)} thinks you should watch</Txt>
          <Txt variant="title">{title.name}</Txt>
          <Txt variant="small" tone="muted">{joinFacts([title.type === 'tv' ? 'TV' : null, title.year, title.genres.join(', ')])}</Txt>
          <Score value={title.score} />
        </View>
      </View>
      {item.note !== '' && <View style={styles.note}><Txt>“{item.note}”</Txt></View>}
      <RecommendationButtons item={item} />
      {item.reasons.length > 0 && (
        <>
          <Txt variant="heading">Why {firstName(sender)} recommends it</Txt>
          <ReasonTags values={item.reasons} />
        </>
      )}
      {others.length > 0 && (
        <>
          <Txt variant="heading">Also recommended by</Txt>
          <PeopleCard>{others.map((r) => <AppPersonRow key={r.id} person={r.sender} detail={r.note ? `“${r.note}”` : undefined} />)}</PeopleCard>
        </>
      )}
      {title.overview !== '' && (
        <>
          <Txt variant="heading">About</Txt>
          <Txt>{title.overview}</Txt>
        </>
      )}
      <Button kind="outline" icon="information-outline" label="Full details" onPress={() => router.push({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } })} />
      <Button kind="outline" icon="send" label="Recommend to someone else" onPress={() => open({ kind: 'recommend', title })} />
      <ReportButton row label="Report this recommendation" target={{ kind: 'recommendation', id: item.id }} person={sender} onBlocked={goBack} />
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  note: { padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
