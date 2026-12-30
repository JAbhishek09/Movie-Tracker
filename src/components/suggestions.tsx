import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useForYou, useMoreFrom } from '@/features/suggestions/api';
import { reasonOf, rowHeading } from '@/features/suggestions/pick';
import type { Details, Maker } from '@/features/titles/api';
import { space } from '@/theme';

import { Loading } from './state-view';
import { Txt } from './text';
import { TitleShelf } from './title-grid';

/** On Home. An extra, so it stays quiet when it has nothing or cannot load. */
export function ForYou() {
  const { rows, loading } = useForYou();
  if (loading) return <><Txt variant="heading">For you</Txt><Loading /></>;
  return rows.map((row) => (
    <View key={row.key} style={styles.row}>
      <Txt variant="heading">{row.heading}</Txt>
      <TitleShelf titles={row.titles} cardWidth={132} detail={(title) => reasonOf(title.makers)} />
    </View>
  ));
}

const personPage = (maker: Maker) => ({ pathname: '/person/[id]', params: { id: String(maker.id) } }) as const;

/** On a title's page: its director or creator, then its leads. */
export function MoreFrom({ title }: { title: Details }) {
  return useMoreFrom(title).map(({ maker, titles }) => (
    <View key={`${maker.role}-${maker.id}`} style={styles.row}>
      <View style={styles.heading}>
        <Txt variant="heading" style={{ flex: 1 }}>{rowHeading(maker)}</Txt>
        <Link href={personPage(maker)} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`See all by ${maker.name}`} hitSlop={12}><Txt variant="label" tone="accentText">See all</Txt></Pressable>
        </Link>
      </View>
      <TitleShelf titles={titles} cardWidth={112} />
    </View>
  ));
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
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  names: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: space.sm },
});
