import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Poster, TitleRow } from '@/components/titles';
import { type CustomList, moved, useListActions, useLists } from '@/features/lists/api';
import { EditListSheet, ListItemSheet } from '@/features/lists/sheets';
import { joinFacts, plural } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

export default function ListScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const lists = useLists();
  const list = lists.data?.find((l) => l.id === id);
  if (list) return <ListPage list={list} />;
  return (
    <Screen layout="page" header={<Header onBack={goBack} />}>
      {lists.isPending ? <Loading /> : lists.data ? (
        <Empty icon="playlist-remove" title="List not found" body="It may have been deleted." />
      ) : <ErrorState error={lists.error} onRetry={() => void lists.refetch()} />}
    </Screen>
  );
}

function ListPage({ list }: { list: CustomList }) {
  const { reorder } = useListActions();
  const [editing, setEditing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [opened, setOpened] = useState<number | null>(null);
  const item = list.items.find((i) => i.title.id === opened);
  const addTitles = () => router.push({ pathname: '/search', params: { list: String(list.id) } });
  return (
    <Screen layout="page" scroll={false} header={
      <Header onBack={goBack} title={list.name} subtitle={joinFacts([plural(list.items.length, 'title'), list.visibility === 'friends' ? 'Shared with friends' : 'Only you'])}
        right={<IconButton name="pencil-outline" label="Edit list" onPress={() => setEditing(true)} />} />
    }>
      <FlatList
        data={list.items}
        keyExtractor={(i) => String(i.title.id)}
        contentContainerStyle={styles.page}
        ListHeaderComponent={list.items.length > 0 ? (
          <View style={{ gap: space.md }}>
            {list.description !== '' && <Txt tone="muted">{list.description}</Txt>}
            <View style={styles.tools}>
              <Button kind="outline" icon="plus" label="Add titles" onPress={addTitles} />
              {list.items.length > 1 && <Button kind="outline" icon={ordering ? 'check' : 'swap-vertical'} label={ordering ? 'Done' : 'Reorder'} onPress={() => setOrdering(!ordering)} />}
            </View>
          </View>
        ) : undefined}
        ListEmptyComponent={<Empty icon="playlist-plus" title="This list is empty" body={list.description || 'Add movies and shows, then put them in any order.'} action={{ label: 'Add titles', onPress: addTitles }} />}
        renderItem={({ item: row, index }) => (ordering ? (
          <View style={styles.order}>
            <Txt variant="label" tone="muted" style={{ width: 26 }}>{index + 1}</Txt>
            <Poster path={row.title.posterPath} name="" width={36} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={2}>{row.title.name}</Txt>
            <View style={index === 0 && styles.off}>
              <IconButton name="arrow-up" label={`Move ${row.title.name} up`} onPress={() => void reorder(list, moved(list.items, index, -1))} />
            </View>
            <View style={index === list.items.length - 1 && styles.off}>
              <IconButton name="arrow-down" label={`Move ${row.title.name} down`} onPress={() => void reorder(list, moved(list.items, index, 1))} />
            </View>
          </View>
        ) : (
          <TitleRow title={row.title} onMenu={() => setOpened(row.title.id)} extra={row.note !== '' && <Txt variant="small" tone="muted">{row.note}</Txt>} />
        ))}
      />
      {editing && <EditListSheet list={list} onClose={() => setEditing(false)} onDeleted={() => router.replace('/my-movies?tab=lists')} />}
      {item && <ListItemSheet list={list} item={item} onClose={() => setOpened(null)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: space.md, padding: space.lg, paddingBottom: 90, flexGrow: 1 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  order: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  off: { opacity: 0.3, pointerEvents: 'none' },
});
