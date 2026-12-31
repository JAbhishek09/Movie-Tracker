import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Ambient } from '@/components/ambient';
import { Avatar } from '@/components/avatar';
import { Bell } from '@/components/bell';
import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Deck, useDeckState } from '@/components/deck';
import { EventRow } from '@/components/groups';
import { Icon, type IconName } from '@/components/icon';
import { WatchingRow } from '@/components/library-rows';
import { RecommendationCard } from '@/components/recommendations';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { ForYou } from '@/components/suggestions';
import { Txt } from '@/components/text';
import { TitleShelf } from '@/components/title-grid';
import { useSession } from '@/features/auth/session';
import { useHighlights } from '@/features/groups/api';
import { today as getToday, useLibrary } from '@/features/library/api';
import { isWatching } from '@/features/library/episodes';
import { listOf } from '@/features/library/lists';
import { usePeople, useRecommendations } from '@/features/social/api';
import { greeting, plural } from '@/features/titles/format';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

export default function Home() {
  const { profile } = useSession();
  const { wide } = useLayout();
  const library = useLibrary();
  const recommendations = useRecommendations();
  const people = usePeople();
  const groupNews = useHighlights().data?.activity ?? [];
  const items = library.data ?? [];
  const day = getToday();
  const inbox = recommendations.data?.filter((r) => r.status === 'inbox') ?? [];
  const watching = items.filter(isWatching).sort((a, b) => (b.lastEpisodeAt ?? '').localeCompare(a.lastEpisodeAt ?? ''));
  const watchlist = listOf(items, 'watchlist', { kind: 'all', sort: 'recent', search: '' }, day).filter((item) => !isWatching(item));
  const requests = people.data?.filter((p) => p.state === 'received').length ?? 0;
  const deck = useDeckState();
  const noFriends = people.data?.every((p) => p.state !== 'friends') ?? false;

  return (
    <Screen
      inTabs
      layout="page"
      behind={<Ambient path={deck.cards[deck.at]?.title.posterPath ?? null} height={wide ? 720 : 620} />}
      header={
        <View style={styles.top}>
          {wide ? <Txt variant="title" style={{ flex: 1 }}>{`${greeting(new Date().getHours())}, ${profile?.name?.split(' ')[0] ?? ''}`}</Txt> : (
            <>
              <View style={{ flex: 1, alignItems: 'flex-start' }}><Brand /></View>
              <Bell />
              <Link href="/settings" asChild>
                <Pressable accessibilityRole="button" accessibilityLabel="Settings"><Avatar name={profile?.name} path={profile?.photo_path} size={42} /></Pressable>
              </Link>
            </>
          )}
        </View>
      }>
      {library.isPending ? <Loading /> : !library.data ? <ErrorState error={library.error} onRetry={() => void library.refetch()} /> : (
        <>
          <Deck deck={deck} />
          <Prompt icon="dice-5-outline" title="Can’t decide?" body="Tell us the mood, get one answer." onPress={() => router.push('/mood')} />
          {requests > 0 && <Prompt icon="account-heart-outline" title={plural(requests, 'friend request')} body="See who wants to connect." onPress={() => router.push('/friends')} />}
          {watching.length > 0 && (
            <>
              <Txt variant="heading">Continue watching</Txt>
              {watching.slice(0, 3).map((item) => <WatchingRow key={item.id} item={item} today={day} />)}
            </>
          )}
          {inbox.length > 0 && (
            <>
              <Heading title="Sent to you" all="See all recommendations" onAll={() => router.push('/recommendations')} />
              <View style={wide && styles.grid}>
                {inbox.slice(0, wide ? 4 : 3).map((item) => (
                  <View key={item.id} style={wide ? styles.half : { paddingBottom: space.md }}><RecommendationCard item={item} /></View>
                ))}
              </View>
            </>
          )}
          {recommendations.isError && !recommendations.data && <Button kind="outline" icon="refresh" label="Could not load recommendations. Try again" onPress={() => void recommendations.refetch()} />}
          {groupNews.length > 0 && (
            <>
              <Heading title="From your groups" all="See all groups" onAll={() => router.push('/groups')} />
              <View style={styles.news}>{groupNews.map((event) => <EventRow key={`${event.group.id}-${event.kind}-${event.person.id}-${event.title?.id}`} event={event} where={event.group} />)}</View>
            </>
          )}
          <ForYou />
          {watchlist.length > 0 && (
            <>
              <Heading title="Your watchlist" all="See all watchlist" onAll={() => router.push('/my-movies?tab=watchlist')} />
              <TitleShelf titles={watchlist.slice(0, 10)} cardWidth={112} />
            </>
          )}
          {noFriends && <Prompt icon="account-plus-outline" title="Find your friends" body="Add people whose taste you trust, and swap recommendations." onPress={() => router.push('/friends')} />}
          {watchlist.length + watching.length === 0 && (
            <>
              <Prompt icon="plus-circle-outline" title="Add your first title" body="Save something to watch, or mark a movie you have seen." onPress={() => router.push('/search?add=1')} />
              <Prompt icon="compass-outline" title="Discover something new" body="Browse what is popular, or pick a genre." onPress={() => router.push('/discover')} />
            </>
          )}
          {inbox.length === 0 && !noFriends && (recommendations.data?.length ?? 0) > 0 && (
            <Button kind="outline" icon="inbox-outline" label="Your recommendations" onPress={() => router.push('/recommendations')} />
          )}
        </>
      )}
    </Screen>
  );
}

function Heading({ title, all, onAll }: { title: string; all: string; onAll: () => void }) {
  return (
    <View style={styles.heading}>
      <Txt variant="heading">{title}</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={all} hitSlop={12} onPress={onAll}><Txt variant="label" tone="muted">See all</Txt></Pressable>
    </View>
  );
}

function Prompt({ icon, title, body, onPress }: { icon: IconName; title: string; body: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.prompt, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={28} color={colors.star} />
      <View style={{ flex: 1 }}>
        <Txt variant="label">{title}</Txt>
        <Txt variant="small" tone="muted">{body}</Txt>
      </View>
      <Icon name="chevron-right" color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  half: { width: '50%', padding: 6 },
  news: { paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: colors.card },
  prompt: {
    minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg,
    borderRadius: radius.lg, backgroundColor: colors.card,
  },
});
