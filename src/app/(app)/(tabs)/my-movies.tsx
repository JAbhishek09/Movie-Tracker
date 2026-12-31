import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { IconButton } from '@/components/icon';
import { DiaryRow, LibraryList, LibraryRow, WatchingRow } from '@/components/library-rows';
import { ListCards } from '@/components/list-cards';
import { Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleShelf } from '@/components/title-grid';
import { VerdictBar } from '@/components/verdict';
import { JustWatchCredit } from '@/components/where-to-watch';
import { today as getToday, useDiary, useLibrary, useTags } from '@/features/library/api';
import { groupDiary, isWatching } from '@/features/library/episodes';
import { diaryHeading, isUpcoming, type Kind, listOf, type ListName, type Sort, statsOf, watchTime } from '@/features/library/lists';
import { type DiaryEntry, type LibraryItem, type Verdict, verdicts } from '@/features/library/types';
import { includedOn, useAvailability, useMyServices } from '@/features/services/api';
import { TAB_BAR } from '@/lib/use-layout';
import { useOnline } from '@/lib/use-online';
import { colors, radius, space } from '@/theme';

type Tab = 'overview' | ListName | 'lists' | 'diary';
const tabs: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' }, { value: 'watchlist', label: 'Watchlist' }, { value: 'watched', label: 'Watched' },
  { value: 'favorites', label: 'Favorites' }, { value: 'lists', label: 'Lists' }, { value: 'diary', label: 'Diary' },
];
const discover = { label: 'Discover movies', onPress: () => router.push('/discover') };

export default function MyMovies() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = tabs.find((t) => t.value === params.tab)?.value ?? 'overview';
  const show = (next: Tab) => router.setParams({ tab: next });
  const library = useLibrary();
  const online = useOnline();
  return (
    <Screen inTabs layout="page" scroll={false} header={<Header big title="My Movies" />}>
      <View style={styles.tabs}><ChipRow label="My Movies" options={tabs} value={tab} onChange={show} /></View>
      {!online && <Txt variant="small" tone="muted" style={styles.offline}>You are offline. This is your last saved copy.</Txt>}
      {library.isPending ? <Loading /> : !library.data ? (
        <ErrorState error={library.error} onRetry={() => void library.refetch()} />
      ) : tab === 'overview' ? (
        <Overview items={library.data} show={show} />
      ) : tab === 'lists' ? (
        <ListCards />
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
  const watching = items.filter(isWatching).sort((a, b) => (b.lastEpisodeAt ?? '').localeCompare(a.lastEpisodeAt ?? ''));
  const watchlist = listOf(items, 'watchlist', { kind: 'all', sort: 'recent', search: '' }, day).filter((item) => !isWatching(item));
  const favorites = listOf(items, 'favorites', { kind: 'all', sort: 'recent', search: '' }, day);
  const rated = Object.values(stats.verdicts).some((count) => count > 0);
  if (stats.watchlist + stats.watched + stats.favorites + watching.length === 0) {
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
          {watching.length > 0 && (
            <View style={{ gap: space.md }}>
              <Txt variant="heading">Continue watching</Txt>
              {watching.slice(0, 5).map((item) => <WatchingRow key={item.id} item={item} today={day} />)}
            </View>
          )}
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
  const [kind, setKind] = useState<Kind>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [search, setSearch] = useState('');
  const [verdict, setVerdict] = useState<Verdict | undefined>();
  const [filters, setFilters] = useState(false);
  const day = getToday();
  const everything = listOf(items, list, { kind: 'all', sort: 'recent', search: '' }, day);
  const [onMine, setOnMine] = useState(false);
  const mine = useMyServices().data;
  const services = (mine && mine.services[mine.country]) ?? [];
  const filtering = list === 'watchlist' && onMine && services.length > 0;
  const available = useAvailability(mine?.country, everything.map((item) => item.id), filtering);
  const where = new Map((available.data ?? []).map((a) => [a.titleId, includedOn(a.offers, services).join(', ')]));
  const unchecked = (available.data ?? []).filter((a) => a.offers === null).length;
  const shown = listOf(items, list, { kind, sort, search, verdict }, day).filter((item) => !filtering || where.get(item.id));
  const ready = shown.filter((item) => !isUpcoming(item, day));
  const stats = statsOf(items);

  if (everything.length === 0) return <Empty {...empties[list]} action={discover} />;

  const kinds: { value: Kind; label: string }[] = [
    { value: 'all', label: `All (${everything.length})` }, { value: 'movie', label: 'Movies' }, { value: 'tv', label: 'Web series' },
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
      where={filtering ? where : undefined}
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
          <View style={styles.find}>
            <View style={{ flex: 1 }}><Field label={`Search ${list}`} hideLabel icon="magnify" placeholder={`Search your ${list}`} autoCorrect={false}
            value={search} onChangeText={setSearch} onClear={() => setSearch('')} /></View>
            <View style={[styles.filter, (filters || sort !== 'recent' || Boolean(verdict)) && { backgroundColor: colors.cream }]}>
              <IconButton name="tune-variant" label={filters ? 'Hide sorting' : 'Sort and filter'} color={filters || sort !== 'recent' || verdict ? colors.ink : colors.text} onPress={() => setFilters(!filters)} />
            </View>
          </View>
          <View style={styles.bleed}><ChipRow label="Type" options={kinds} value={kind} onChange={setKind} /></View>
          {filters && <View style={styles.bleed}><ChipRow label="Sort by" options={sorts} value={sort} onChange={setSort} /></View>}
          {filters && list === 'watched' && (
            <View style={styles.bleed}>
              <ChipRow<Verdict | undefined> label="Verdict" value={verdict} onChange={setVerdict}
                options={[{ value: undefined, label: 'Any verdict' }, ...verdicts.map((v) => ({ value: v.value as Verdict | undefined, label: v.label }))]} />
            </View>
          )}
          {list === 'watchlist' && (
            <View style={styles.services}>
              <Chip label="On my services" selected={filtering} onPress={() => (services.length > 0 ? setOnMine(!onMine) : router.push('/services'))} />
              {filtering && <JustWatchCredit />}
            </View>
          )}
          {filtering && unchecked > 0 && <Txt variant="small" tone="muted">{unchecked} could not be checked right now.</Txt>}
          {list === 'watchlist' && ready.length > 1 && <Button kind="outline" icon="shuffle-variant" label="Pick one for me" onPress={shuffle} />}
        </View>
      }
      empty={filtering && available.isPending ? <Loading label="Checking your services" />
        : filtering && available.isError ? <ErrorState error={available.error} onRetry={() => void available.refetch()} />
          : <Empty icon="magnify-close" title="No matches" body={filtering ? 'Nothing here is on your services right now.' : 'Nothing here fits that search or filter.'} />}
    />
  );
}

type Line = { key: string; heading: string } | { key: string; entry: DiaryEntry };

function Diary({ items }: { items: LibraryItem[] }) {
  const [tag, setTag] = useState<string | undefined>();
  const diary = useDiary(tag);
  const tags = useTags().data ?? [];
  if (diary.isPending) return <Loading />;
  if (!diary.data) return <ErrorState error={diary.error} onRetry={() => void diary.refetch()} />;

  const lines: Line[] = [];
  let last = '';
  for (const entry of groupDiary(diary.data.pages.flat())) {
    const heading = diaryHeading(entry.watchedOn ?? '');
    if (heading !== last) lines.push({ key: `h-${heading}`, heading });
    last = heading;
    lines.push({ key: String(entry.ids[0]), entry });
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
      ListHeaderComponent={tags.length > 0 || tag ? (
        <View style={styles.bleed}>
          <ChipRow<string | undefined> label="Tag" value={tag} onChange={setTag}
            options={[{ value: undefined, label: 'Everything' }, ...[...new Set([...tags, ...(tag ? [tag] : [])])].map((t) => ({ value: t as string | undefined, label: `#${t}` }))]} />
        </View>
      ) : undefined}
      ListEmptyComponent={tag ? <Empty icon="tag-outline" title="Nothing with this tag" body="Pick another tag, or show everything." /> :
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
  page: { width: '100%', maxWidth: 1160, alignSelf: 'center', gap: space.md, padding: space.lg, paddingBottom: TAB_BAR, flexGrow: 1 },
  stats: { flexDirection: 'row', borderRadius: radius.lg, backgroundColor: colors.card, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  find: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  filter: { width: 54, height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  tools: { gap: space.md, padding: 6, paddingBottom: space.sm },
  bleed: { marginHorizontal: -space.lg },
  services: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
});
