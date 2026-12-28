import { FlatList, View } from 'react-native';

import type { Summary } from '@/features/titles/api';
import { useLayout } from '@/lib/use-layout';
import { space } from '@/theme';

import { TitleCard } from './titles';

export function TitleGrid({ titles }: { titles: Summary[] }) {
  const { columns } = useLayout();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -space.sm }}>
      {titles.map((title) => (
        <View key={title.id} style={{ width: `${100 / columns}%`, padding: space.sm }}>
          <TitleCard title={title} width="100%" />
        </View>
      ))}
    </View>
  );
}

/** A swipeable row on phones. On wide screens, full rows, because a mouse cannot swipe. */
export function TitleShelf({ titles, cardWidth }: { titles: Summary[]; cardWidth: number }) {
  const { wide, columns } = useLayout();
  if (wide) return <TitleGrid titles={titles.slice(0, columns * 2)} />;
  return (
    <FlatList
      horizontal
      data={titles}
      keyExtractor={(title) => String(title.id)}
      renderItem={({ item }) => <TitleCard title={item} width={cardWidth} />}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space.lg, flexGrow: 0 }}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
    />
  );
}
