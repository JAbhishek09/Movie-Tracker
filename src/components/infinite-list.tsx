import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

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
  columns?: 1 | 2;
};

export function InfiniteList<T extends { id: number }>({ query, items, renderItem, empty, header, columns = 1 }: Props<T>) {
  if (query.isPending) return <Loading />;
  if (query.isError && items.length === 0) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <FlatList
      key={columns}
      data={items}
      numColumns={columns}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <View style={columns === 2 ? { width: '50%', padding: 6 } : undefined}>{renderItem(item)}</View>}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={columns === 2
        ? { padding: space.sm, paddingBottom: space.xl, flexGrow: 1 }
        : { padding: space.lg, paddingBottom: space.xl, gap: space.md, flexGrow: 1 }}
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
