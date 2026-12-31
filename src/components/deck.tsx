import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibraryActions } from '@/features/library/api';
import { useDeck } from '@/features/suggestions/deck';
import type { Summary } from '@/features/titles/api';
import { joinFacts } from '@/features/titles/format';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Loading } from './state-view';
import { Txt } from './text';
import { Poster } from './titles';
import { bestOffer, useOpenOffer } from './where-to-watch';

const pageOf = (title: Summary) => ({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } }) as const;

const pickByMood = () => router.push('/mood');

export type DeckState = ReturnType<typeof useDeck> & { at: number; next: () => void };
/** Kept by Home, because the poster in front also colours the page. */
export function useDeckState(): DeckState {
  const deck = useDeck();
  const [turn, setTurn] = useState(0);
  return { ...deck, at: deck.cards.length > 0 ? turn % deck.cards.length : 0, next: () => setTurn(turn + 1) };
}

/** One answer to "kya dekhu?", with the next ones waiting at its sides. */
export function Deck({ deck }: { deck: DeckState }) {
  const { wide } = useLayout();
  const { setWatchlist } = useLibraryActions();
  const { cards, at, next } = deck;
  const card = cards[at];
  const found = card && deck.offersOf(card.title.id);
  const best = bestOffer(found?.offers, deck.services);
  const { open, opening } = useOpenOffer(card?.title, deck.country, found?.link);
  if (!card) return deck.loading ? <View style={{ height: 420 }}><Loading label="Finding something for you" /></View> : null;
  const { title } = card;
  const beside = (step: number) => cards[(at + step + cards.length) % cards.length];
  const facts = joinFacts([title.type === 'tv' ? 'Web series' : null, title.year, title.genres.slice(0, 2).join(', ')]);
  const watch = best
    ? <Button icon="play" busy={opening !== null} label={`Watch on ${best.name}`} onPress={() => void open(best)} />
    : <Button label="See details" onPress={() => router.push(pageOf(title))} />;
  const front = (width: number) => (
    <Link href={pageOf(title)} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={joinFacts([title.name, title.year])} style={styles.front}><Poster path={title.posterPath} name={title.name} width={width} rounded /></Pressable>
    </Link>
  );
  const why = <View style={styles.why}><Icon name="star-four-points-outline" size={17} color={colors.star} /><Txt style={{ flexShrink: 1 }}>{card.reason}</Txt></View>;

  if (wide) {
    return (
      <View style={styles.panel}>
        <View style={{ flex: 1, gap: space.lg }}>
          <Txt variant="display" numberOfLines={3} style={styles.big}>{title.name}</Txt>
          <Txt>{facts}</Txt>
          {why}
          <View style={styles.wideButtons}>
            {watch}
            <Button kind="outline" icon="bookmark-outline" label="Save" onPress={() => void setWatchlist(title, true)} />
            {cards.length > 1 && <Button kind="outline" icon="shuffle-variant" label="Show another" onPress={next} />}
            <Button kind="outline" icon="dice-5-outline" label="Can’t decide?" onPress={pickByMood} />
          </View>
        </View>
        <View style={styles.pile}>
          {front(186)}
          {cards.length > 1 && <View style={styles.under} aria-hidden><Poster path={beside(1)?.title.posterPath ?? null} name="" width={142} rounded /></View>}
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.stage}>
        {cards.length > 2 && <View style={[styles.side, { left: -108 }]} aria-hidden pointerEvents="none"><Poster path={beside(-1)?.title.posterPath ?? null} name="" width={176} rounded /></View>}
        {cards.length > 1 && <View style={[styles.side, { right: -108 }]} aria-hidden pointerEvents="none"><Poster path={beside(1)?.title.posterPath ?? null} name="" width={176} rounded /></View>}
        {front(222)}
      </View>
      <View style={styles.words}>
        <Txt variant="title" center numberOfLines={2}>{title.name}</Txt>
        <Txt center tone="muted">{facts}</Txt>
        {why}
      </View>
      <View style={styles.buttons}>
        <Round icon="bookmark-outline" label={`Save ${title.name}`} onPress={() => void setWatchlist(title, true)} />
        <View style={{ flex: 1 }}>{watch}</View>
        {cards.length > 1 && <Round icon="shuffle-variant" label="Show another" onPress={next} />}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Can’t decide?" onPress={pickByMood} style={({ pressed }) => [styles.mood, pressed && { opacity: 0.6 }]}>
        <Icon name="dice-5-outline" size={20} color={colors.star} />
        <Txt variant="label">Can’t decide?</Txt>
        <Txt tone="muted">Pick by mood</Txt>
      </Pressable>
    </View>
  );
}

function Round({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.round, pressed && { opacity: 0.6 }]}><Icon name={icon} size={24} /></Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { height: 352, alignItems: 'center', marginHorizontal: -space.lg, overflow: 'hidden' },
  front: { borderRadius: 18, boxShadow: '0 12px 28px rgba(0,0,0,0.45)' },
  side: { position: 'absolute', top: 34, opacity: 0.5 },
  words: { alignItems: 'center', gap: 4 },
  why: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  buttons: { flexDirection: 'row', gap: 10 },
  round: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  mood: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  panel: { flexDirection: 'row', alignItems: 'center', gap: space.xxl, paddingVertical: 28, paddingHorizontal: 36, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.07)' },
  big: { fontSize: 64, lineHeight: 64 },
  wideButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pile: { width: 284, flexDirection: 'row', alignItems: 'center' },
  under: { position: 'absolute', right: 0, zIndex: -1, opacity: 0.55 },
});
