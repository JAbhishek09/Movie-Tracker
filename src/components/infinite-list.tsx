import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { PAGE, useLayout } from '@/lib/use-layout';
import { colors, space } from '@/theme';

import { Button } from './button';
import { ErrorState, Loading } from './state-view';

type Query = {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};
type Props<T> = {
  query: Query;
  items: T[];
  renderItem: (item: T) => ReactElement;
  empty: ReactElement;
  header?: ReactElement;
  /** Posters in a grid. Without it, items are rows: one across on phones, two on wide screens. */
  grid?: boolean;
};

export function InfiniteList<T extends { id: number }>({ query, items, renderItem, empty, header, grid }: Props<T>) {
  const layout = useLayout();
  const columns = grid ? layout.columns : layout.wide ? 2 : 1;
  if (query.isPending) return <Loading />;
  if (query.isError && items.length === 0) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <FlatList
      key={columns}
      data={items}
      numColumns={columns}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <View style={{ width: `${100 / columns}%`, padding: 6 }}>{renderItem(item)}</View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={{ width: '100%', maxWidth: PAGE, alignSelf: 'center', padding: 10, paddingBottom: space.xl, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) query.fetchNextPage();
      }}
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator color={colors.accent} style={{ padding: space.lg }} />
        ) : query.isFetchNextPageError ? (
          <Button kind="link" label="Could not load more. Try again" onPress={() => query.fetchNextPage()} />
        ) : undefined
      }
    />
  );
}
