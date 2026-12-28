import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibraryActions, useLibraryItem, useVerdictTotals } from '@/features/library/api';
import { useSheet } from '@/features/library/sheets';
import type { Summary } from '@/features/titles/api';
import { joinFacts, longDate, plural } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Txt } from './text';
import { Stars, VerdictBadge, VerdictBar } from './verdict';

/** Watchlist, watched and favorite, at the top of a title's page. */
export function TitleActions({ title }: { title: Summary }) {
  const { item, ready } = useLibraryItem(title.id);
  const { setWatchlist, setFavorite } = useLibraryActions();
  const open = useSheet();
  const action = (icon: IconName, label: string, on: boolean, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-selected={on}
      disabled={!ready} onPress={onPress}
      style={({ pressed }) => [styles.action, on && styles.on, (pressed || !ready) && { opacity: 0.55 }]}>
      <Icon name={icon} color={on ? colors.accentText : colors.text} />
      <Txt variant="small" center>{label}</Txt>
    </Pressable>
  );
  const listed = item?.inWatchlist ?? false;
  const favorite = item?.favorite ?? false;
  const times = item?.timesWatched ?? 0;
  return (
    <View style={styles.actions}>
      {action(listed ? 'bookmark' : 'bookmark-outline', listed ? 'In Watchlist' : 'Watchlist', listed, () => void setWatchlist(title, !listed))}
      {action(times ? 'check-circle' : 'check-circle-outline', times > 1 ? `Watched ${times} times` : times ? 'Watched' : 'Mark Watched', times > 0, () => open({ kind: 'watch', title }))}
      {action(favorite ? 'heart' : 'heart-outline', 'Favorite', favorite, () => void setFavorite(title, !favorite))}
    </View>
  );
}

/** Your verdict and note, then what everyone thought once enough people have voted. */
export function MyRecord({ title }: { title: Summary }) {
  const { item, ready } = useLibraryItem(title.id);
  const totals = useVerdictTotals(title.id).data;
  const open = useSheet();
  const [revealed, setRevealed] = useState(false);
  if (!ready) return null;
  const day = item?.noteAt?.slice(0, 10) ?? null;
  return (
    <>
      {item?.verdict && (
        <View style={styles.card}>
          <View style={styles.head}>
            <Txt variant="heading" style={{ flex: 1 }}>Your verdict</Txt>
            <Edit label="Edit verdict" onPress={() => open({ kind: 'rate', title })} />
          </View>
          <View style={styles.line}>
            <VerdictBadge value={item.verdict} />
            {item.stars !== null && <Stars value={item.stars} />}
          </View>
          {item.review !== '' && (item.hasSpoiler && !revealed ? (
            <Button kind="outline" label="Show my review (has spoilers)" onPress={() => setRevealed(true)} />
          ) : <Txt>{item.review}</Txt>)}
          <Txt variant="small" tone="muted">
            {joinFacts([
              item.lastWatchedOn && `Watched ${longDate(item.lastWatchedOn)}`,
              item.visibility === 'only_me' ? 'Only me' : 'Friends',
            ])}
          </Txt>
        </View>
      )}
      {item && item.timesWatched > 0 && !item.verdict && (
        <Button kind="outline" icon="pencil-outline" label="Add your verdict" onPress={() => open({ kind: 'rate', title })} />
      )}
      {item?.note ? (
        <View style={styles.card}>
          <View style={styles.head}>
            <Txt variant="heading" style={{ flex: 1 }}>Private note</Txt>
            <Edit label="Edit note" onPress={() => open({ kind: 'note', title })} />
          </View>
          <Txt>{item.note}</Txt>
          <Txt variant="small" tone="muted">{joinFacts([longDate(day), 'Only you can see this'])}</Txt>
        </View>
      ) : (
        <Button kind="outline" icon="note-plus-outline" label="Add a private note" onPress={() => open({ kind: 'note', title })} />
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="outline" icon="playlist-plus" label="Add to a list" onPress={() => open({ kind: 'lists', title })} /></View>
        <View style={{ flex: 1 }}><Button kind="outline" icon="account-group-outline" label="Add to a group" onPress={() => open({ kind: 'groups', title })} /></View>
      </View>
      {totals && (
        <View style={styles.card}>
          <Txt variant="heading">Everyone’s verdict</Txt>
          <VerdictBar counts={totals} />
          <Txt variant="small" tone="muted">{plural(totals.total, 'vote')}. Totals only, no names.</Txt>
        </View>
      )}
    </>
  );
}

function Edit({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onPress}>
      <Txt variant="label" tone="accentText">Edit</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
  action: {
    flex: 1, minHeight: 68, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 4,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  on: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  head: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
});
