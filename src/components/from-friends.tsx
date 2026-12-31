import { type Href, Link } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { type Highlights } from '@/features/groups/types';
import type { Verdict } from '@/features/library/types';
import { firstName, type Recommendation } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';
import { joinFacts, timeAgo } from '@/features/titles/format';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

import { Avatar } from './avatar';
import { Txt } from './text';
import { Poster } from './titles';
import { Stamp } from './verdict';

type Card = { title: Summary; href: Href; who?: { name: string; photo_path: string | null }; did: string; more: string; verdict?: Verdict | null; isNew?: boolean };

const pageOf = (title: Summary) => ({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } }) as const;
const did = { recommended: 'recommended', watched: 'watched', rated: 'rated', added: 'added' } as const;

/** Sent to me first, then what happened in groups, then what is popular there. Each title once. */
export function friendCards(inbox: Recommendation[], news: Highlights | undefined): Card[] {
  const cards: Card[] = inbox.map((item) => ({
    title: item.title, href: { pathname: '/recommendation/[id]', params: { id: String(item.id) } }, who: item.sender, isNew: !item.readAt,
    did: `${firstName(item.sender)} recommended`, more: item.note ? `“${item.note}”` : `To you • ${timeAgo(item.createdAt)}`,
  }));
  // A recommendation says more than "watched", so it wins when both are about one title.
  const events = [...news?.activity ?? []].sort((a, b) => Number(b.kind === 'recommended') - Number(a.kind === 'recommended'));
  for (const { kind, title, person, group, at, note, verdict } of events) {
    if (!title || kind === 'created' || kind === 'joined') continue;
    cards.push({ title, href: pageOf(title), who: person, verdict, did: `${firstName(person)} ${did[kind]}`, more: note ? `“${note}”` : joinFacts([group.name, timeAgo(at)]) });
  }
  for (const title of news?.picks ?? []) cards.push({ title, href: pageOf(title), did: 'Popular in your groups', more: joinFacts([title.type === 'tv' ? 'Web series' : null, title.year]) });
  const seen = new Set<number>();
  return cards.filter(({ title }) => !seen.has(title.id) && seen.add(title.id));
}

/** Posters, each with the friend who brought it up. */
export function FromFriends({ cards }: { cards: Card[] }) {
  const { wide, columns } = useLayout();
  if (wide) {
    return (
      <View style={styles.grid}>
        {cards.slice(0, columns).map((card) => <View key={card.title.id} style={{ width: `${100 / columns}%`, padding: space.sm }}><FriendCard card={card} width="100%" /></View>)}
      </View>
    );
  }
  return (
    <FlatList
      horizontal
      data={cards.slice(0, 12)}
      keyExtractor={(card) => String(card.title.id)}
      renderItem={({ item }) => <FriendCard card={item} width={148} />}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space.lg, flexGrow: 0 }}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
    />
  );
}

function FriendCard({ card, width }: { card: Card; width: number | '100%' }) {
  const { title, who } = card;
  return (
    <Link href={card.href} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${card.isNew ? 'New: ' : ''}${joinFacts([title.name, card.did, card.more])}`} style={{ width, gap: 4 }}>
        <View style={{ marginBottom: who ? 14 : 4 }}>
          <Poster path={title.posterPath} name={title.name} width="100%" />
          {card.isNew && <View style={styles.new}><Txt variant="small" tone="ink">New</Txt></View>}
          {card.verdict && <View style={styles.stamp}><Stamp value={card.verdict} size={14} solid /></View>}
          {who && <View style={styles.face}><Avatar name={who.name} path={who.photo_path} size={34} /></View>}
        </View>
        <Txt variant="label" numberOfLines={1}>{title.name}</Txt>
        <Txt variant="small" numberOfLines={1}>{card.did}</Txt>
        <Txt variant="small" tone="muted" numberOfLines={2}>{card.more}</Txt>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -space.sm },
  face: { position: 'absolute', left: 8, bottom: -14, borderRadius: 99, borderWidth: 3, borderColor: colors.background },
  stamp: { position: 'absolute', right: 6, bottom: 10 },
  new: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: colors.text },
});
