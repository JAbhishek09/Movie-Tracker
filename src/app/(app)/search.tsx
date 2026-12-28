import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { InfiniteList } from '@/components/infinite-list';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { Txt } from '@/components/text';
import { PersonRow, TitleRow } from '@/components/titles';
import { useSession } from '@/features/auth/session';
import { joinPages, type SearchTab, useSearch } from '@/features/titles/api';
import { useRecentSearches } from '@/features/titles/recent';
import { useDebounced } from '@/lib/use-debounced';
import { PAGE } from '@/lib/use-layout';
import { colors, space } from '@/theme';

const tabs: { value: SearchTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'TV Shows' },
  { value: 'person', label: 'People' },
];

export default function Search() {
  const { session } = useSession();
  const [text, setText] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const query = useDebounced(text.trim(), 350);
  const results = useSearch(query, tab);
  const { recent, remember, clear } = useRecentSearches(session?.user.id ?? '');

  return (
    <Screen
      layout="page"
      scroll={false}
      header={
        <Header onBack={goBack} center={
          <Field label="Search" hideLabel icon="magnify" placeholder="Movies, actors, directors…" autoFocus autoCorrect={false}
            returnKeyType="search" maxLength={100} value={text} onChangeText={setText} onSubmitEditing={() => { if (text.trim()) remember(text.trim()); }} onClear={() => setText('')} />
        } />
      }>
      {query === '' ? (
        recent.length === 0 ? (
          <Empty icon="movie-search-outline" title="Search everything" body="Look up a movie, a TV show, an actor or a director." />
        ) : (
          <View style={styles.column}>
            <View style={styles.recentHead}>
              <Txt variant="heading">Recent searches</Txt>
              <Button kind="link" label="Clear" onPress={clear} />
            </View>
            {recent.map((term) => (
              <Pressable key={term} accessibilityRole="button" onPress={() => setText(term)} style={styles.recent}>
                <Icon name="history" color={colors.muted} />
                <Txt style={{ flex: 1 }} numberOfLines={1}>{term}</Txt>
              </Pressable>
            ))}
          </View>
        )
      ) : (
        <>
          <View style={styles.chips}><ChipRow label="Show" options={tabs} value={tab} onChange={setTab} /></View>
          <View style={{ flex: 1 }} onTouchEnd={() => remember(query)}>
            <InfiniteList
              query={results}
              items={joinPages(results.data?.pages)}
              renderItem={(item) => ('type' in item ? <TitleRow title={item} /> : <PersonRow person={item} />)}
              empty={<Empty icon="magnify-close" title="No results" body={`Nothing matches “${query}”. Check the spelling or try fewer words.`} />}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { width: '100%', maxWidth: PAGE, alignSelf: 'center' },
  column: { width: '100%', maxWidth: PAGE, alignSelf: 'center', padding: space.lg },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recent: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
