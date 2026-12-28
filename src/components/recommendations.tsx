import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibraryActions, useLibraryItem } from '@/features/library/api';
import { useSheet } from '@/features/library/sheets';
import { useSocialActions } from '@/features/social/api';
import { firstName, type Reason, reasons, type Recommendation } from '@/features/social/types';
import { joinFacts, timeAgo } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

import { Avatar } from './avatar';
import { Icon, type IconName } from './icon';
import { Txt } from './text';
import { Poster, Score } from './titles';

export function ReasonTags({ values }: { values: Reason[] }) {
  return (
    <View style={styles.tags}>
      {reasons.filter((r) => values.includes(r.value)).map((r) => (
        <View key={r.value} style={styles.tag}>
          <Icon name={r.icon} size={15} color={colors.accentText} />
          <Txt variant="small">{r.label}</Txt>
        </View>
      ))}
    </View>
  );
}

/** What can be done with a recommendation, which depends on where it stands. */
export function RecommendationButtons({ item }: { item: Recommendation }) {
  const { item: mine, ready } = useLibraryItem(item.title.id);
  const { setWatchlist } = useLibraryActions();
  const { dismiss, restore, alreadyWatched } = useSocialActions();
  const open = useSheet();
  const button = (icon: IconName, label: string, onPress: () => void, main = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${item.title.name}`} disabled={!ready} onPress={onPress}
      style={({ pressed }) => [styles.button, main && styles.main, (pressed || !ready) && { opacity: 0.55 }]}>
      <Icon name={icon} size={18} />
      <Txt variant="small" numberOfLines={1}>{label}</Txt>
    </Pressable>
  );
  if (item.status === 'dismissed') return <View style={styles.buttons}>{button('undo-variant', 'Bring back', () => void restore(item))}</View>;
  if (item.status === 'watched') {
    return mine?.verdict ? null : <View style={styles.buttons}>{button('pencil-outline', 'Add your verdict', () => open({ kind: 'rate', title: item.title }))}</View>;
  }
  return (
    <View style={styles.buttons}>
      {item.status === 'inbox' && button('bookmark-plus-outline', 'Watchlist', () => void setWatchlist(item.title, true), true)}
      {mine && mine.timesWatched > 0
        ? button('check', 'Seen it', () => void alreadyWatched(item))
        : button('check', 'Watched', () => open({ kind: 'watch', title: item.title }), item.status === 'accepted')}
      {button('close', 'Dismiss', () => void dismiss(item))}
    </View>
  );
}

export function RecommendationCard({ item }: { item: Recommendation }) {
  const isNew = !item.readAt && item.status === 'inbox';
  return (
    <View style={styles.card}>
      <Link href={{ pathname: '/recommendation/[id]', params: { id: String(item.id) } }} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={`${isNew ? 'New: ' : ''}${item.title.name}, from ${item.sender.name}`} style={styles.top}>
          <Poster path={item.title.posterPath} name={item.title.name} width={78} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.sender}>
              <Avatar path={item.sender.photo_path} size={22} />
              <Txt variant="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{joinFacts([firstName(item.sender), timeAgo(item.createdAt)])}</Txt>
              {isNew && <View style={styles.new}><Txt variant="small">New</Txt></View>}
            </View>
            <Txt variant="heading" numberOfLines={2}>{item.title.name}</Txt>
            <Txt variant="small" tone="muted" numberOfLines={1}>{joinFacts([item.title.type === 'tv' ? 'TV' : null, item.title.year, item.title.genres.slice(0, 2).join(', ')])}</Txt>
            <Score value={item.title.score} />
            {item.note !== '' && <Txt variant="small" numberOfLines={2}>“{item.note}”</Txt>}
          </View>
        </Pressable>
      </Link>
      <RecommendationButtons item={item} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  top: { flexDirection: 'row', gap: space.md },
  sender: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  new: { paddingHorizontal: 7, borderRadius: radius.pill, backgroundColor: colors.accentDim, borderWidth: 1, borderColor: colors.accent },
  buttons: { flexDirection: 'row', gap: space.sm },
  button: {
    flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised,
  },
  main: { backgroundColor: colors.accent, borderColor: colors.accent },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tag: {
    minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
});
