import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { IconButton } from '@/components/icon';
import { InfiniteList } from '@/components/infinite-list';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleCard } from '@/components/titles';
import { genres } from '@/features/onboarding/genres';
import { type Filters, joinPages, type Sort, type TitleType, useBrowse } from '@/features/titles/api';
import { PAGE, useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

const types: { value: TitleType; label: string }[] = [{ value: 'movie', label: 'Movies' }, { value: 'tv', label: 'TV Shows' }];
const sorts: { value: Sort; label: string }[] = [
  { value: 'popular', label: 'Popular' }, { value: 'rating', label: 'Rating' }, { value: 'newest', label: 'Newest' },
];

export default function GenreBrowse() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const genre = genres.find((g) => g.slug === slug);
  const [type, setType] = useState<TitleType>('movie');
  const [sort, setSort] = useState<Sort>('popular');
  const [filters, setFilters] = useState<Filters>({});
  const [open, setOpen] = useState(false);
  const { wide } = useLayout();
  const results = useBrowse(slug, type, sort, filters);
  const active = Object.values(filters).filter((v) => v !== undefined).length;

  if (!genre) {
    return <Screen layout="page" header={<Header onBack={goBack} />}><Empty icon="movie-off-outline" title="Not found" body="There is no such genre." /></Screen>;
  }
  return (
    <Screen
      layout="page"
      scroll={false}
      header={
        <Header onBack={goBack} title={genre.label} right={
          <IconButton name={active ? 'filter' : 'filter-outline'} label={active ? `Filters, ${active} on` : 'Filters'}
            color={active ? colors.accentText : colors.text} onPress={() => setOpen(true)} />
        } />
      }>
      <View style={[styles.chips, wide && { flexDirection: 'row' }]}>
        <ChipRow label="Type" options={types} value={type} onChange={setType} />
        <ChipRow label="Sort by" options={sorts} value={sort} onChange={setSort} />
      </View>
      <InfiniteList
        grid
        query={results}
        items={joinPages(results.data?.pages)}
        renderItem={(title) => <TitleCard title={title} width="100%" />}
        empty={
          <Empty icon="movie-off-outline" title="No matches" body="Nothing fits these filters."
            action={active ? { label: 'Clear filters', onPress: () => setFilters({}) } : undefined} />
        }
      />
      {open && <FilterSheet value={filters} onClose={() => setOpen(false)} onApply={(next) => { setFilters(next); setOpen(false); }} />}
    </Screen>
  );
}

const any = { value: undefined, label: 'Any' };
const thisYear = new Date().getFullYear();
const yearOptions = [any, ...Array.from({ length: 12 }, (_, i) => ({ value: thisYear - i, label: String(thisYear - i) }))];
const scoreOptions = [any, ...[5, 6, 7, 8].map((n) => ({ value: n, label: `${n}+` }))];
const languageOptions = [
  any, { value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }, { value: 'ta', label: 'Tamil' },
  { value: 'te', label: 'Telugu' }, { value: 'ml', label: 'Malayalam' }, { value: 'kn', label: 'Kannada' },
  { value: 'bn', label: 'Bengali' }, { value: 'mr', label: 'Marathi' }, { value: 'pa', label: 'Punjabi' },
  { value: 'ko', label: 'Korean' }, { value: 'ja', label: 'Japanese' }, { value: 'es', label: 'Spanish' }, { value: 'fr', label: 'French' },
];

function FilterSheet({ value, onApply, onClose }: { value: Filters; onApply: (next: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return (
    <Modal transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close filters" style={[styles.scrim, wide && StyleSheet.absoluteFill]} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }, wide && styles.dialog]}>
        <ScrollView contentContainerStyle={{ gap: space.md }}>
          <Txt variant="title">Filters</Txt>
          <Txt variant="label">Minimum TMDB score</Txt>
          <ChipRow wrap label="Minimum score" options={scoreOptions} value={draft.minScore} onChange={(minScore) => setDraft({ ...draft, minScore })} />
          <Txt variant="label">Original language</Txt>
          <ChipRow<string | undefined> wrap label="Language" options={languageOptions} value={draft.language} onChange={(language) => setDraft({ ...draft, language })} />
          <Txt variant="label">Year</Txt>
          <ChipRow wrap label="Year" options={yearOptions} value={draft.year} onChange={(year) => setDraft({ ...draft, year })} />
        </ScrollView>
        <Button label="Show results" onPress={() => onApply(draft)} />
        <Button kind="link" label="Clear all" onPress={() => onApply({})} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chips: { width: '100%', maxWidth: PAGE, alignSelf: 'center' },
  dialog: { marginVertical: 'auto', padding: space.xl, borderRadius: 22, borderWidth: 1, borderColor: colors.border },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { maxHeight: '80%', width: '100%', maxWidth: 560, alignSelf: 'center', gap: space.sm, padding: space.lg, backgroundColor: colors.raised, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderRadius: radius.sm },
});
