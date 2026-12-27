import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { GenreTile } from '@/components/genre-tile';
import { Icon } from '@/components/icon';
import { Header, Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleCard } from '@/components/titles';
import { genres } from '@/features/onboarding/genres';
import { useTrending } from '@/features/titles/api';
import { colors, radius, space } from '@/theme';

export default function Discover() {
  const trending = useTrending();
  return (
    <Screen inTabs header={<Header title="Discover" subtitle="Find your next movie or show" />}>
      <Pressable accessibilityRole="search" accessibilityLabel="Search movies, shows, actors and directors" onPress={() => router.push('/search')} style={styles.search}>
        <Icon name="magnify" color={colors.muted} />
        <Txt tone="muted" numberOfLines={1} style={{ flex: 1 }}>Search movies, actors, directors…</Txt>
      </Pressable>
      <Txt variant="heading">Trending this week</Txt>
      {trending.isPending ? <Loading /> : trending.isError ? (
        <ErrorState error={trending.error} onRetry={() => void trending.refetch()} />
      ) : (
        <FlatList
          horizontal
          data={trending.data.items}
          keyExtractor={(title) => String(title.id)}
          renderItem={({ item }) => <TitleCard title={item} width={132} />}
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
        />
      )}
      <Txt variant="heading">Browse by genre</Txt>
      <View style={styles.grid}>
        {genres.map((genre) => (
          <GenreTile key={genre.slug} genre={genre} onPress={() => router.push({ pathname: '/genre/[slug]', params: { slug: genre.slug } })} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: '2.7%', rowGap: space.md },
});
