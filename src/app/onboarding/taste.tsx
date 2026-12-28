import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { StepScreen } from '@/components/step-screen';
import { Txt } from '@/components/text';
import { Poster } from '@/components/titles';
import { loadFavoriteIds, saveFavorites } from '@/features/onboarding/api';
import { useStep } from '@/features/onboarding/use-step';
import { joinPages, type Page, type Summary, useBrowse, useSearch } from '@/features/titles/api';
import { plural } from '@/features/titles/format';
import { queryClient } from '@/lib/query';
import { useDebounced } from '@/lib/use-debounced';
import { colors, radius, space } from '@/theme';

const GRID = 12;

export default function TasteStep() {
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim(), 400);
  const saved = useQuery({ queryKey: ['my-favorites'], queryFn: loadFavoriteIds });
  const [changed, setChanged] = useState<number[] | null>(null);
  const { busy, error, go, back } = useStep('people');
  const picked = changed ?? saved.data ?? [];

  const popular = useBrowse(undefined, 'movie', 'rating');
  const found = useSearch(query, 'all');
  const results = query ? found : popular;
  // The "all" and genre lists only ever contain titles, never people.
  const titles = joinPages(results.data?.pages as Page<Summary>[] | undefined).slice(0, GRID);

  const toggle = (id: number) => setChanged(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
  const next = () =>
    go(async () => {
      await saveFavorites(picked, saved.data ?? []);
      queryClient.setQueryData(['my-favorites'], picked);
    });

  return (
    <StepScreen step={6} onBack={() => back('genres')} busy={busy} error={error} onSkip={() => void go()}
      note={`${plural(picked.length, 'title')} selected`}
      action={{ label: 'Continue', disabled: picked.length === 0 || !saved.isSuccess, onPress: () => void next() }}>
      <Txt variant="hero" center>What movies do you <Txt variant="hero" tone="accentText">love?</Txt></Txt>
      <Txt center tone="muted">Your picks are saved to Favorites.</Txt>
      <Field label="Search for a movie or show" hideLabel icon="magnify" placeholder="Search for a movie or show"
        autoCorrect={false} value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
      {results.isPending || saved.isPending ? <Loading /> : results.isError || saved.isError ? (
        <ErrorState error={results.error ?? saved.error} onRetry={() => { void results.refetch(); void saved.refetch(); }} />
      ) : titles.length === 0 ? (
        <Empty icon="magnify-close" title="No matches" body="Check the spelling or try another title." />
      ) : (
        <View style={styles.grid}>
          {titles.map((title) => {
            const selected = picked.includes(title.id);
            return (
              <Pressable key={title.id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
                accessibilityLabel={`${title.name}, ${title.year ?? 'year unknown'}`} onPress={() => toggle(title.id)} style={styles.item}>
                <View style={[styles.ring, selected && styles.selected]}>
                  <Poster path={title.posterPath} name={title.name} width="100%" />
                  {selected && <View style={styles.tick}><Icon name="check-circle" color={colors.accentText} /></View>}
                </View>
                <Txt variant="small" center numberOfLines={1}>{title.name}</Txt>
              </Pressable>
            );
          })}
        </View>
      )}
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '3.5%', rowGap: space.md },
  item: { width: '31%', gap: 4 },
  ring: { borderRadius: radius.sm + 2, borderWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: colors.accent },
  tick: { position: 'absolute', top: 4, right: 4, borderRadius: 11, backgroundColor: colors.background },
});
