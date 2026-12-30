import { FlatList, View } from 'react-native';

import type { Summary } from '@/features/titles/api';
import { useLayout } from '@/lib/use-layout';
import { space } from '@/theme';

import { TitleCard } from './titles';

type Props<T> = {
  titles: T[];
  /** One more line under a card, such as why it is suggested. */
  detail?: (title: T) => string;
};

export function TitleGrid<T extends Summary>({ titles, detail }: Props<T>) {
  const { columns } = useLayout();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -space.sm }}>
      {titles.map((title) => (
        <View key={title.id} style={{ width: `${100 / columns}%`, padding: space.sm }}>
          <TitleCard title={title} width="100%" detail={detail?.(title)} />
        </View>
      ))}
    </View>
  );
}

/** A swipeable row on phones. On wide screens, full rows, because a mouse cannot swipe. */
export function TitleShelf<T extends Summary>({ titles, cardWidth, detail }: Props<T> & { cardWidth: number }) {
  const { wide, columns } = useLayout();
  if (wide) return <TitleGrid titles={titles.slice(0, columns * 2)} detail={detail} />;
  return (
    <FlatList
      horizontal
      data={titles}
      keyExtractor={(title) => String(title.id)}
      renderItem={({ item }) => <TitleCard title={item} width={cardWidth} detail={detail?.(item)} />}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space.lg, flexGrow: 0 }}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
    />
  );
}
