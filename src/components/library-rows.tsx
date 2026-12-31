import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { episodeLabel, episodesLabel, episodeTotal, isWatching, nextUp, seenCount, waitingFor } from '@/features/library/episodes';
import type { ListName } from '@/features/library/lists';
import { useSheet } from '@/features/library/sheets';
import type { DiaryEntry, LibraryItem } from '@/features/library/types';
import { joinFacts, longDate, plural } from '@/features/titles/format';
import { PAGE, TAB_BAR, useLayout } from '@/lib/use-layout';
import { colors, space } from '@/theme';

import { Icon, IconButton } from './icon';
import { ProgressBar } from './progress-bar';
import { Txt } from './text';
import { TitleCard, TitleRow } from './titles';
import { Stamp, Stars, VerdictBadge } from './verdict';

/** Verdict, stars and the start of a review. Spoilers stay hidden, even your own. */
function Mine({ item }: { item: LibraryItem }) {
  if (!item.verdict) return null;
  return (
    <>
      <View style={styles.line}>
        <VerdictBadge value={item.verdict} />
        {item.stars !== null && <Stars value={item.stars} />}
      </View>
      {item.review !== '' && (
        <Txt variant="small" tone="muted" numberOfLines={2}>{item.hasSpoiler ? 'Your review has spoilers' : `“${item.review}”`}</Txt>
      )}
    </>
  );
}

const dayOf = (time: string | null) => {
  if (!time) return null;
  const date = new Date(time);
  return longDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
};
function contextOf(item: LibraryItem, list: ListName, today: string) {
  if (list === 'watched') {
    return joinFacts([
      item.lastWatchedOn ? `Watched ${longDate(item.lastWatchedOn)}` : 'Watched, date not saved',
      item.timesWatched > 1 ? plural(item.timesWatched, 'time') : null,
    ]);
  }
  if (list === 'watchlist' && item.releaseDate && item.releaseDate > today) return `Coming ${longDate(item.releaseDate)}`;
  const added = dayOf(list === 'watchlist' ? item.watchlistedAt : item.favoritedAt);
  return added ? `Added ${added}` : '';
}

/** How far into a show you are, and what comes next. */
function Progress({ item, today }: { item: LibraryItem; today: string }) {
  if (!isWatching(item)) return null;
  const count = seenCount(item.episodesSeen);
  const total = Math.max(episodeTotal(item.seasons), count);
  const next = nextUp(item.seasons, item.episodesSeen);
  const waiting = waitingFor(next, item.nextEpisode, today);
  return (
    <View style={{ gap: 5, paddingVertical: 3 }}>
      <Txt variant="small">{joinFacts([`${count} of ${total} watched`, waiting ? `Up to date, next on ${longDate(waiting.airDate)}` : next ? `Next: ${episodeLabel(next.season, next.episode)}` : 'All episodes seen'])}</Txt>
      <ProgressBar value={count} total={total} />
    </View>
  );
}

export function WatchingRow({ item, today }: { item: LibraryItem; today: string }) {
  const open = useSheet();
  return <TitleRow title={item} onMenu={() => open({ kind: 'actions', title: item })} extra={<Progress item={item} today={today} />} />;
}

type LibraryRowProps = { item: LibraryItem; list: ListName; today: string; where?: string };
export function LibraryRow({ item, list, today, where }: LibraryRowProps) {
  const open = useSheet();
  return (
    <TitleRow
      title={item}
      onMenu={() => open({ kind: 'actions', title: item })}
      extra={
        <>
          <Mine item={item} />
          <Progress item={item} today={today} />
          {where && <Txt variant="small" tone="accentText">On {where}</Txt>}
          <Txt variant="small" tone="muted">{contextOf(item, list, today)}</Txt>
        </>
      }
    />
  );
}

export function DiaryRow({ entry, item }: { entry: DiaryEntry; item?: LibraryItem }) {
  const open = useSheet();
  return (
    <TitleRow
      title={entry.title}
      menuLabel={`Edit diary entry for ${entry.title.name}`}
      onMenu={() => open({ kind: 'entry', entry })}
      extra={
        <>
          {entry.episodes.length > 0 ? <Txt variant="small">{episodesLabel(entry.episodes)}</Txt> : item && <Mine item={item} />}
          <View style={styles.line}>
            <Txt variant="small" tone="muted">{longDate(entry.watchedOn)}</Txt>
            {entry.place && (
              <View style={styles.place}>
                <Icon name={entry.place === 'home' ? 'home-outline' : 'theater'} size={15} color={colors.muted} />
                <Txt variant="small" tone="muted">{entry.place === 'home' ? 'At home' : 'In the cinema'}</Txt>
              </View>
            )}
          </View>
          {entry.tags.length > 0 && <Txt variant="small" tone="accentText">{entry.tags.map((tag) => `#${tag}`).join('  ')}</Txt>}
        </>
      }
    />
  );
}

/** Poster first. The stamp says what you thought, the line under it what matters in this list. */
function LibraryTile({ item, list, today, where }: LibraryRowProps) {
  const open = useSheet();
  const waiting = isWatching(item);
  const next = waiting ? nextUp(item.seasons, item.episodesSeen) : null;
  const line = where ? `On ${where}` : next ? `Next: ${episodeLabel(next.season, next.episode)}` : contextOf(item, list, today);
  return (
    <View style={{ gap: 6 }}>
      <TitleCard title={item} width="100%" plain detail={line} />
      {item.verdict && <View style={styles.stamp} pointerEvents="none"><Stamp solid value={item.verdict} size={13} tilt={5} /></View>}
      <View style={styles.dots}><IconButton name="dots-vertical" label={`Options for ${item.name}`} onPress={() => open({ kind: 'actions', title: item })} /></View>
    </View>
  );
}

type ListProps = { items: LibraryItem[]; list: ListName; today: string; header: ReactElement; empty: ReactElement; where?: Map<number, string> };
export function LibraryList({ items, list, today, header, empty, where }: ListProps) {
  const { wide, columns: most } = useLayout();
  const columns = wide ? most : 3;
  return (
    <FlatList
      key={columns}
      data={items}
      numColumns={columns}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <View style={{ width: `${100 / columns}%`, padding: 6 }}><LibraryTile item={item} list={list} today={today} where={where?.get(item.id)} /></View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  stamp: { position: 'absolute', top: 8, right: 5 },
  dots: { position: 'absolute', right: -4, bottom: -4 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: 2 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  list: { width: '100%', maxWidth: PAGE, alignSelf: 'center', padding: 10, paddingBottom: TAB_BAR, flexGrow: 1 },
});
