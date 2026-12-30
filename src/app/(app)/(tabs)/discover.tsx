import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GenreTile } from '@/components/genre-tile';
import { Icon } from '@/components/icon';
import { Header, Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleShelf } from '@/components/title-grid';
import { useInCinemas } from '@/features/cinema/api';
import { useHighlights } from '@/features/groups/api';
import { genres } from '@/features/onboarding/genres';
import { useMyServices } from '@/features/services/api';
import { useTrending } from '@/features/titles/api';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

export default function Discover() {
  const trending = useTrending();
  const picks = useHighlights().data?.picks ?? [];
  // Only India for now, because that is where the booking buttons lead.
  const cinemas = useInCinemas(useMyServices().data?.country === 'IN');
  const { wide } = useLayout();
  return (
    <Screen inTabs layout="page" header={<Header title="Discover" subtitle="Find your next movie or show" />}>
      <Pressable accessibilityRole="search" accessibilityLabel="Search movies, shows, actors and directors" onPress={() => router.push('/search')} style={styles.search}>
        <Icon name="magnify" color={colors.muted} />
        <Txt tone="muted" numberOfLines={1} style={{ flex: 1 }}>Search movies, actors, directors…</Txt>
      </Pressable>
      {picks.length > 0 && (
        <>
          <Txt variant="heading">Popular in your groups</Txt>
          <TitleShelf titles={picks} cardWidth={132} />
        </>
      )}
      {cinemas.data && cinemas.data.items.length > 0 && (
        <>
          <Txt variant="heading">In cinemas now</Txt>
          <TitleShelf titles={cinemas.data.items} cardWidth={132} />
        </>
      )}
      <Txt variant="heading">Trending this week</Txt>
      {trending.isPending ? <Loading /> : trending.isError ? (
        <ErrorState error={trending.error} onRetry={() => void trending.refetch()} />
      ) : (
        <TitleShelf titles={trending.data.items} cardWidth={132} />
      )}
      <Txt variant="heading">Browse by genre</Txt>
      <View style={[styles.grid, wide && { columnGap: '1.5%' }]}>
        {genres.map((genre) => (
          <GenreTile key={genre.slug} genre={genre} onPress={() => router.push({ pathname: '/genre/[slug]', params: { slug: genre.slug } })} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: '2.7%', rowGap: space.md },
});
