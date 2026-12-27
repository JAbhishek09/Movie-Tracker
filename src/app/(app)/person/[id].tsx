import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Portrait, TitleCard } from '@/components/titles';
import { usePerson } from '@/features/titles/api';
import { space } from '@/theme';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = usePerson(Number(id));
  return (
    <Screen header={<Header onBack={goBack} />}>
      {person.isPending ? <Loading /> : person.isError ? (
        <ErrorState error={person.error} onRetry={() => void person.refetch()} />
      ) : (
        <>
          <View style={styles.top}>
            <Portrait path={person.data.photoPath} size={110} />
            <Txt variant="title" center>{person.data.name}</Txt>
            <Txt tone="muted">{person.data.knownFor}</Txt>
          </View>
          <Txt variant="heading">Known for</Txt>
          {person.data.titles.length === 0 ? (
            <Empty icon="movie-off-outline" title="No titles" body="No movies or shows are listed for this person." />
          ) : (
            <View style={styles.grid}>
              {person.data.titles.map((title) => (
                <View key={title.id} style={{ width: '48%' }}><TitleCard title={title} width="100%" /></View>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.lg },
});
