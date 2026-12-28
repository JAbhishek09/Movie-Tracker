import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { DiaryRow, LibraryList, LibraryRow } from '@/components/library-rows';
import { Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleShelf } from '@/components/title-grid';
import { VerdictBar } from '@/components/verdict';
import { today as getToday, useDiary, useLibrary } from '@/features/library/api';
import { diaryHeading, isUpcoming, type Kind, listOf, type ListName, type Sort, statsOf, watchTime } from '@/features/library/lists';
import { type DiaryEntry, type LibraryItem, type Verdict, verdicts } from '@/features/library/types';
import { useLayout } from '@/lib/use-layout';
import { useOnline } from '@/lib/use-online';
import { colors, radius, space } from '@/theme';

type Tab = 'overview' | ListName | 'diary';
const tabs: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' }, { value: 'watchlist', label: 'Watchlist' }, { value: 'watched', label: 'Watched' },
  { value: 'favorites', label: 'Favorites' }, { value: 'diary', label: 'Diary' },
];
const discover = { label: 'Discover movies', onPress: () => router.push('/discover') };

export default function MyMovies() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = tabs.find((t) => t.value === params.tab)?.value ?? 'overview';
  const show = (next: Tab) => router.setParams({ tab: next });
  const library = useLibrary();
  const online = useOnline();
  return (
    <Screen inTabs layout="page" scroll={false} header={<Header title="My Movies" subtitle="Your personal movie collection" />}>
      <View style={styles.tabs}><ChipRow label="My Movies" options={tabs} value={tab} onChange={show} /></View>
      {!online && <Txt variant="small" tone="muted" style={styles.offline}>You are offline. This is your last saved copy.</Txt>}
      {library.isPending ? <Loading /> : !library.data ? (
        <ErrorState error={library.error} onRetry={() => void library.refetch()} />
      ) : tab === 'overview' ? (
        <Overview items={library.data} show={show} />
      ) : tab === 'diary' ? (
        <Diary items={library.data} />
      ) : (
        // The key gives each list its own search and filters.
        <List key={tab} list={tab} items={library.data} />
      )}
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt variant="title">{value}</Txt>
      <Txt variant="small" tone="muted" center>{label}</Txt>
    </View>
  );
}

function Overview({ items, show }: { items: LibraryItem[]; show: (tab: Tab) => void }) {
  const stats = statsOf(items);
  const day = getToday();
  const watchlist = listOf(items, 'watchlist', { kind: 'all', sort: 'recent', search: '' }, day);
  const favorites = listOf(items, 'favorites', { kind: 'all', sort: 'recent', search: '' }, day);
  const rated = Object.values(stats.verdicts).some((count) => count > 0);
  if (stats.watchlist + stats.watched + stats.favorites === 0) {
    return (
      <Empty icon="bookmark-outline" title="Start your collection" action={discover}
        body="Save something to watch, or mark a movie you have already seen." />
    );
  }
  return (
    <FlatList
      data={watchlist.slice(0, 5)}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <LibraryRow item={item} list="watchlist" today={day} />}
      contentContainerStyle={styles.page}
      ListHeaderComponent={
        <View style={{ gap: space.lg }}>
          <View style={styles.stats}>
            <Stat value={String(stats.watchlist)} label="Watchlist" />
            <Stat value={String(stats.watched)} label="Watched" />
            <Stat value={String(stats.favorites)} label="Favorites" />
            <Stat value={watchTime(stats.minutes)} label="Watch time" />
          </View>
          {rated && (
            <View style={styles.card}>
              <Txt variant="heading">Your verdicts</Txt>
              <VerdictBar counts={stats.verdicts} />
              {stats.averageStars !== null && <Txt variant="small" tone="muted">{stats.averageStars.toFixed(1)} of 5 stars on average</Txt>}
            </View>
          )}
          {favorites.length > 0 && (
            <>
              <Heading title="Favorites" onAll={() => show('favorites')} />
              <TitleShelf titles={favorites.slice(0, 10)} cardWidth={112} />
            </>
          )}
          {watchlist.length > 0 && <Heading title="Next to watch" onAll={() => show('watchlist')} />}
        </View>
      }
    />
  );
}

function Heading({ title, onAll }: { title: string; onAll: () => void }) {
  return (
    <View style={styles.heading}>
      <Txt variant="heading">{title}</Txt>
      <Button kind="link" label={`See all ${title === 'Favorites' ? 'favorites' : 'watchlist'}`} onPress={onAll} />
    </View>
  );
}

const sorts: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Recent' }, { value: 'name', label: 'A–Z' }, { value: 'year', label: 'Newest' }, { value: 'score', label: 'Top score' },
];
const empties = {
  watchlist: { icon: 'bookmark-outline', title: 'Your watchlist is empty', body: 'Save movies and shows here so you never forget them.' },
  watched: { icon: 'check-circle-outline', title: 'Nothing watched yet', body: 'Mark something as watched and give it a verdict.' },
  favorites: { icon: 'heart-outline', title: 'No favorites yet', body: 'Tap the heart on anything you love.' },
} as const;

function List({ list, items }: { list: ListName; items: LibraryItem[] }) {
  const { wide } = useLayout();
  const [kind, setKind] = useState<Kind>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [search, setSearch] = useState('');
  const [verdict, setVerdict] = useState<Verdict | undefined>();
  const day = getToday();
  const everything = listOf(items, list, { kind: 'all', sort: 'recent', search: '' }, day);
  const shown = listOf(items, list, { kind, sort, search, verdict }, day);
  const ready = shown.filter((item) => !isUpcoming(item, day));
  const stats = statsOf(items);

  if (everything.length === 0) return <Empty {...empties[list]} action={discover} />;

  const kinds: { value: Kind; label: string }[] = [
    { value: 'all', label: `All (${everything.length})` }, { value: 'movie', label: 'Movies' }, { value: 'tv', label: 'TV Shows' },
    ...(list === 'watchlist' ? [{ value: 'upcoming' as const, label: 'Upcoming' }] : []),
  ];
  const shuffle = () => {
    const pick = ready[Math.floor(Math.random() * ready.length)];
    if (pick) router.push({ pathname: '/title/[type]/[id]', params: { type: pick.type, id: String(pick.tmdbId) } });
  };

  return (
    <LibraryList
      items={shown}
      list={list}
      today={day}
      header={
        <View style={styles.tools}>
          {list === 'watched' && (
            <View style={styles.stats}>
              <Stat value={String(stats.watched)} label="Watched" />
              <Stat value={String(stats.thisYear)} label="This year" />
              <Stat value={watchTime(stats.minutes)} label="Watch time" />
              {stats.averageStars !== null && <Stat value={stats.averageStars.toFixed(1)} label="Average stars" />}
            </View>
          )}
          <Field label={`Search ${list}`} hideLabel icon="magnify" placeholder={`Search your ${list}`} autoCorrect={false}
            value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
          <View style={[styles.bleed, wide && { flexDirection: 'row' }]}>
            <ChipRow label="Type" options={kinds} value={kind} onChange={setKind} />
            <ChipRow label="Sort by" options={sorts} value={sort} onChange={setSort} />
          </View>
          {list === 'watched' && (
            <View style={styles.bleed}>
              <ChipRow<Verdict | undefined> label="Verdict" value={verdict} onChange={setVerdict}
                options={[{ value: undefined, label: 'Any verdict' }, ...verdicts.map((v) => ({ value: v.value as Verdict | undefined, label: v.label }))]} />
            </View>
          )}
          {list === 'watchlist' && ready.length > 1 && <Button kind="outline" icon="shuffle-variant" label="Pick one for me" onPress={shuffle} />}
        </View>
      }
      empty={<Empty icon="magnify-close" title="No matches" body="Nothing here fits that search or filter." />}
    />
  );
}

type Line = { key: string; heading: string } | { key: string; entry: DiaryEntry };

function Diary({ items }: { items: LibraryItem[] }) {
  const diary = useDiary();
  if (diary.isPending) return <Loading />;
  if (!diary.data) return <ErrorState error={diary.error} onRetry={() => void diary.refetch()} />;

  const lines: Line[] = [];
  let last = '';
  for (const entry of new Map(diary.data.pages.flat().map((e) => [e.id, e])).values()) {
    const heading = diaryHeading(entry.watchedOn ?? '');
    if (heading !== last) lines.push({ key: `h-${heading}`, heading });
    last = heading;
    lines.push({ key: String(entry.id), entry });
  }
  return (
    <FlatList
      data={lines}
      keyExtractor={(line) => line.key}
      renderItem={({ item: line }) => ('heading' in line ? (
        <Txt variant="heading" style={{ paddingTop: space.sm }}>{line.heading}</Txt>
      ) : (
        <DiaryRow entry={line.entry} item={items.find((i) => i.id === line.entry.title.id)} />
      ))}
      ListEmptyComponent={
        <Empty icon="calendar-blank-outline" title="Your diary is empty" body="Everything you watch, day by day, will appear here." action={discover} />
      }
      onEndReachedThreshold={0.6}
      onEndReached={() => { if (diary.hasNextPage && !diary.isFetchingNextPage && !diary.isFetchNextPageError) void diary.fetchNextPage(); }}
      ListFooterComponent={
        diary.isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={{ padding: space.lg }} />
          : diary.isFetchNextPageError ? <Button kind="link" label="Could not load more. Try again" onPress={() => void diary.fetchNextPage()} />
            : undefined
      }
      contentContainerStyle={[styles.page, { maxWidth: 760 }]}
    />
  );
}

const styles = StyleSheet.create({
  tabs: { width: '100%', maxWidth: 1160, alignSelf: 'center' },
  offline: { paddingHorizontal: space.lg, paddingTop: space.xs },
  page: { width: '100%', maxWidth: 1160, alignSelf: 'center', gap: space.md, padding: space.lg, paddingBottom: 90, flexGrow: 1 },
  stats: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tools: { gap: space.md, padding: 6, paddingBottom: space.sm },
  bleed: { marginHorizontal: -space.lg },
});
