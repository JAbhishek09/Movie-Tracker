import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleGrid } from '@/components/title-grid';
import { Portrait } from '@/components/titles';
import { byKind, kindLabel } from '@/features/suggestions/pick';
import { usePerson } from '@/features/titles/api';
import { space } from '@/theme';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = usePerson(Number(id));
  return (
    <Screen layout="page" header={<Header onBack={goBack} />}>
      {person.isPending ? <Loading /> : person.isError ? (
        <ErrorState error={person.error} onRetry={() => void person.refetch()} />
      ) : (
        <>
          <View style={styles.top}>
            <Portrait path={person.data.photoPath} size={110} />
            <Txt variant="title" center>{person.data.name}</Txt>
            <Txt tone="muted">{person.data.knownFor}</Txt>
          </View>
          {person.data.titles.length === 0 ? (
            <Empty icon="movie-off-outline" title="No titles" body="No movies or shows are listed for this person." />
          ) : (
            byKind(person.data.titles, 'movie', 40).map((group) => (
              <View key={group.type} style={styles.group}>
                <Txt variant="heading">{kindLabel[group.type]}</Txt>
                <TitleGrid titles={group.titles} />
              </View>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.lg },
  top: { alignItems: 'center', gap: space.sm },
});
