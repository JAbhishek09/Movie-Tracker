import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useForYou, useMoreLike } from '@/features/suggestions/api';
import { byKind, kindLabel, reasonOf } from '@/features/suggestions/pick';
import { type Maker, type Person, type Summary, type TitleType, usePerson } from '@/features/titles/api';
import { useLayout } from '@/lib/use-layout';
import { space } from '@/theme';

import { Button } from './button';
import { ChipRow, Segments } from './chips';
import { Loading } from './state-view';
import { Txt } from './text';
import { TitleShelf } from './title-grid';

type Kind = 'all' | TitleType;

/** On Home. An extra, so it stays quiet when it has nothing or cannot load. */
export function ForYou() {
  const [kind, setKind] = useState<Kind>('all');
  const [more, setMore] = useState(false);
  const { wide } = useLayout();
  const { rows, loading, filling } = useForYou(kind);
  // Two rows at first, one of them web series, so the rest of Home is not pushed far down.
  const second = rows.find((row) => row.key === 'shows-like' && row !== rows[0]) ?? rows[1];
  const shown = kind !== 'all' || more ? rows : rows.filter((row) => row === rows[0] || row === second);
  if (loading) return <><Txt variant="heading">For you</Txt><Loading /></>;
  if (rows.length === 0 && kind === 'all') return null;
  return (
    <>
      <View style={styles.kinds}><Segments<Kind> label="Suggestions" value={kind} onChange={setKind} options={[{ value: 'all', label: 'For you' }, { value: 'movie', label: 'Movies' }, { value: 'tv', label: 'Web series' }]} /></View>
      {rows.length === 0 && (filling ? <Loading /> : <Txt tone="muted">Nothing new here right now. Try again later.</Txt>)}
      {shown.map((row) => (
        <View key={row.key} style={styles.row}>
          <Txt variant="heading">{row.heading}</Txt>
          <TitleShelf titles={row.titles} cardWidth={wide ? 148 : 124} detail={(title) => row.note ?? reasonOf(title.makers)} />
        </View>
      ))}
      {shown.length < rows.length && <Button kind="outline" icon="chevron-down" label="More suggestions" onPress={() => setMore(true)} />}
    </>
  );
}

const personPage = (maker: { id: number }) => ({ pathname: '/person/[id]', params: { id: String(maker.id) } }) as const;

/** Movies in one row and shows in another. */
function Shelves<T extends Summary>({ titles, first, detail }: { titles: T[]; first: TitleType; detail?: (title: T) => string }) {
  const { wide, columns } = useLayout();
  return byKind(titles, first).map((group) => (
    <View key={group.type} style={styles.shelf}>
      <Txt variant="label" tone="muted">{kindLabel[group.type]}</Txt>
      <TitleShelf titles={wide ? group.titles.slice(0, columns) : group.titles} cardWidth={118} detail={detail} />
    </View>
  ));
}

/** Under a title, wherever it is opened: what to watch next, by its stars, its maker and its kind of story. */
export function MoreLike({ title }: { title: Summary }) {
  const { rows, similar, best, loading } = useMoreLike(title);
  const [from, setFrom] = useState('best');
  if (loading && best.length === 0) return <Loading />;
  if (best.length === 0) return null;
  const people = [...rows].sort((a, b) => Number(a.maker.role !== 'actor') - Number(b.maker.role !== 'actor'));
  const chosen = people.find((row) => String(row.maker.id) === from);
  return (
    <View style={styles.row}>
      <View style={styles.heading}>
        <View style={{ flex: 1 }}>
          <Txt variant="display" style={styles.more}>Aur dekho</Txt>
          <Txt variant="small" tone="muted">More like {title.name}</Txt>
        </View>
        {chosen && (
          <Link href={personPage(chosen.maker)} asChild>
            <Pressable accessibilityRole="link" accessibilityLabel={`See all by ${chosen.maker.name}`} hitSlop={12}><Txt variant="label" tone="accentText">See all</Txt></Pressable>
          </Link>
        )}
      </View>
      <View style={styles.bleed}>
        <ChipRow label="Based on" value={from} onChange={setFrom} options={[
          { value: 'best', label: 'Best matches' }, ...people.map(({ maker }) => ({ value: String(maker.id), label: maker.name })), ...(similar.length > 0 ? [{ value: 'similar', label: 'Similar' }] : []),
        ]} />
      </View>
      {chosen ? <Shelves titles={chosen.titles} first={title.type} /> : from === 'similar' ? <Shelves titles={similar} first={title.type} />
        : <Shelves titles={best} first={title.type} detail={(t) => reasonOf(t.makers)} />}
    </View>
  );
}

/** Under an actor or director someone searched for. */
export function PersonTitles({ person }: { person: Person }) {
  const titles = usePerson(person.id).data?.titles ?? [];
  if (titles.length === 0) return null;
  return (
    <View style={styles.row}>
      <Txt variant="heading">{person.knownFor === 'Director' ? 'By' : 'With'} {person.name}</Txt>
      <Shelves titles={titles} first="movie" />
    </View>
  );
}

/** Names that open the person's page. */
export function MakerNames({ makers }: { makers: Maker[] }) {
  return (
    <View style={styles.names}>
      {makers.map((maker, i) => (
        <Link key={maker.id} href={personPage(maker)} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={maker.name} hitSlop={6}>
            <Txt variant="small" tone="accentText">{maker.name}{i < makers.length - 1 ? ',' : ''}</Txt>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.lg },
  kinds: { width: '100%', maxWidth: 460 },
  more: { fontSize: 32, lineHeight: 36 },
  shelf: { gap: space.sm },
  bleed: { marginHorizontal: -space.lg },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  names: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: space.sm },
});
