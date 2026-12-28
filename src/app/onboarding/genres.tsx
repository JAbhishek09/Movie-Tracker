import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GenreTile } from '@/components/genre-tile';
import { ErrorState, Loading } from '@/components/state-view';
import { StepScreen } from '@/components/step-screen';
import { Txt } from '@/components/text';
import { loadGenres, saveGenres } from '@/features/onboarding/api';
import { genres } from '@/features/onboarding/genres';
import { useStep } from '@/features/onboarding/use-step';
import { queryClient } from '@/lib/query';
import { space } from '@/theme';

const MINIMUM = 3;

export default function GenresStep() {
  const saved = useQuery({ queryKey: ['my-genres'], queryFn: loadGenres });
  const [changed, setChanged] = useState<string[] | null>(null);
  const { busy, error, go, back } = useStep('taste');
  const picked = changed ?? saved.data ?? [];

  const toggle = (slug: string) =>
    setChanged(picked.includes(slug) ? picked.filter((s) => s !== slug) : [...picked, slug]);
  const next = () =>
    go(async () => {
      await saveGenres(picked);
      queryClient.setQueryData(['my-genres'], picked);
    });

  return (
    <StepScreen step={5} onBack={() => back('profile')} busy={busy} error={error} onSkip={() => void go()}
      note={`${picked.length} selected`}
      action={{ label: 'Continue', disabled: picked.length < MINIMUM, onPress: () => void next() }}>
      <Txt variant="hero" center>What kind of movies do you <Txt variant="hero" tone="accentText">love?</Txt></Txt>
      <Txt center tone="muted">Pick at least {MINIMUM}.</Txt>
      {saved.isPending ? <Loading /> : saved.isError ? (
        <ErrorState error={saved.error} onRetry={() => void saved.refetch()} />
      ) : (
        <View style={styles.grid}>
          {genres.map((genre) => (
            <GenreTile key={genre.slug} genre={genre} selected={picked.includes(genre.slug)} onPress={() => toggle(genre.slug)} />
          ))}
        </View>
      )}
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: '2.7%', rowGap: space.md },
});
