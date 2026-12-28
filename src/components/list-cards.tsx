import { Link, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useLists } from '@/features/lists/api';
import { EditListSheet } from '@/features/lists/sheets';
import { joinFacts, plural } from '@/features/titles/format';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { Empty, ErrorState, Loading } from './state-view';
import { Txt } from './text';
import { Poster } from './titles';

/** The Lists tab of My Movies. */
export function ListCards() {
  const lists = useLists();
  const columns = useLayout().wide ? 2 : 1;
  const [creating, setCreating] = useState(false);
  if (lists.isPending) return <Loading />;
  if (!lists.data) return <ErrorState error={lists.error} onRetry={() => void lists.refetch()} />;
  return (
    <>
      <FlatList
        key={columns}
        data={lists.data}
        numColumns={columns}
        keyExtractor={(list) => String(list.id)}
        contentContainerStyle={styles.page}
        ListHeaderComponent={lists.data.length > 0 ? <View style={styles.cell}><Button kind="outline" icon="plus" label="New list" onPress={() => setCreating(true)} /></View> : undefined}
        ListEmptyComponent={
          <Empty icon="playlist-star" title="Make your first list" body="Group titles any way you like: rainy days, watch with family, best of the 90s."
            action={{ label: 'New list', onPress: () => setCreating(true) }} />
        }
        renderItem={({ item: list }) => (
          <View style={[styles.cell, { width: `${100 / columns}%` }]}>
            <Link href={{ pathname: '/list/[id]', params: { id: String(list.id) } }} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={`${list.name}, ${plural(list.items.length, 'title')}`} style={styles.card}>
                <View style={styles.posters}>
                  {list.items.slice(0, 3).map((i) => <Poster key={i.title.id} path={i.title.posterPath} name="" width={48} />)}
                  {list.items.length === 0 && <View style={styles.none}><Icon name="playlist-plus" color={colors.muted} /></View>}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="heading" numberOfLines={2}>{list.name}</Txt>
                  <Txt variant="small" tone="muted">{joinFacts([plural(list.items.length, 'title'), list.visibility === 'friends' ? 'Shared' : null])}</Txt>
                  {list.description !== '' && <Txt variant="small" tone="muted" numberOfLines={2}>{list.description}</Txt>}
                </View>
                <Icon name="chevron-right" color={colors.muted} />
              </Pressable>
            </Link>
          </View>
        )}
      />
      {creating && <EditListSheet onClose={() => setCreating(false)} onCreated={(id) => router.push({ pathname: '/list/[id]', params: { id: String(id) } })} />}
    </>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1160, alignSelf: 'center', padding: 10, paddingBottom: 90, flexGrow: 1 },
  cell: { padding: 6 },
  card: {
    minHeight: 98, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  posters: { flexDirection: 'row', gap: 4 },
  none: { width: 48, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.raised },
});
