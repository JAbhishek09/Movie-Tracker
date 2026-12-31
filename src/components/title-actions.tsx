import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibraryActions, useLibraryItem, useVerdictTotals } from '@/features/library/api';
import { useSheet } from '@/features/library/sheets';
import type { Summary } from '@/features/titles/api';
import { joinFacts, longDate, plural } from '@/features/titles/format';
import { PlanSheet } from '@/features/plans/sheets';
import { colors, fonts, radius, space } from '@/theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Txt } from './text';
import { Stars, VerdictBadge, VerdictBar } from './verdict';

/** What you can do with a title, at the top of a title's page. */
export function TitleActions({ title }: { title: Summary }) {
  const { item, ready } = useLibraryItem(title.id);
  const { setWatchlist, setFavorite } = useLibraryActions();
  const open = useSheet();
  const [planning, setPlanning] = useState(false);
  const action = (icon: IconName, label: string, spoken: string, on: boolean, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} aria-selected={on}
      disabled={!ready} onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || !ready) && { opacity: 0.55 }]}>
      <Icon name={icon} color={on ? colors.success : colors.text} size={25} />
      <Txt variant="small" center numberOfLines={1} style={{ fontFamily: fonts.semibold }}>{label}</Txt>
    </Pressable>
  );
  const listed = item?.inWatchlist ?? false;
  const favorite = item?.favorite ?? false;
  const times = item?.timesWatched ?? 0;
  return (
    <View style={styles.actions}>
      {action(listed ? 'bookmark' : 'bookmark-outline', listed ? 'Saved' : 'Save', listed ? 'Saved to Watchlist' : 'Save to Watchlist', listed, () => void setWatchlist(title, !listed))}
      {action(times ? 'check-circle' : 'check-circle-outline', times > 1 ? `Seen ${times}×` : times ? 'Seen' : 'Seen it', times > 1 ? `Seen ${times} times` : times ? 'Seen' : 'Seen it', times > 0, () => open({ kind: 'watch', title }))}
      {action(favorite ? 'heart' : 'heart-outline', 'Favorite', 'Favorite', favorite, () => void setFavorite(title, !favorite))}
      {action('send-outline', 'Send', 'Send to a friend', false, () => open({ kind: 'recommend', title }))}
      {title.type === 'movie' && action('ticket-confirmation-outline', 'Plan', 'Plan with a group', false, () => setPlanning(true))}
      {planning && <PlanSheet title={title} onClose={() => setPlanning(false)} />}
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
      ) : null}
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
  action: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 5 },
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.fill },
  head: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
});
