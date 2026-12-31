import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Segments } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { InfiniteList } from '@/components/infinite-list';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { MoreLike, PersonTitles } from '@/components/suggestions';
import { Txt } from '@/components/text';
import { PersonRow, TitleRow } from '@/components/titles';
import { useSession } from '@/features/auth/session';
import { useSheet } from '@/features/library/sheets';
import { useGroupActions, useMyGroups } from '@/features/groups/api';
import { useListActions, useLists } from '@/features/lists/api';
import { usePeople } from '@/features/social/api';
import { bestMatch } from '@/features/suggestions/pick';
import { joinPages, type SearchTab, type Summary, useSearch } from '@/features/titles/api';
import { useRecentSearches } from '@/features/titles/recent';
import { useToast } from '@/lib/toast';
import { useDebounced } from '@/lib/use-debounced';
import { PAGE } from '@/lib/use-layout';
import { colors, space } from '@/theme';

const tabs: { value: SearchTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'Web series' },
  { value: 'person', label: 'People' },
];

export default function Search() {
  // The Add button opens this page with ?add=1. Tapping a title then offers what to do with it.
  // From a list, ?list=ID makes a tap add the title to it or take it out.
  const params = useLocalSearchParams<{ add?: string; list?: string; to?: string; group?: string }>();
  const adding = params.add === '1';
  // From a friend's page, ?to=ID makes a tap recommend the title to them.
  const friend = usePeople().data?.find((p) => p.id === params.to && p.state === 'friends');
  const list = useLists().data?.find((l) => String(l.id) === params.list);
  const lists = useListActions();
  // From a group, ?group=ID makes a tap share the title there.
  const group = useMyGroups().data?.groups.find((g) => String(g.group.id) === params.group);
  const { add: addToGroup } = useGroupActions();
  const toast = useToast();
  const toggle = async (title: Summary) => {
    const item = list?.items.find((i) => i.title.id === title.id);
    if (!list) return;
    try {
      if (item) await lists.remove(list, item);
      else {
        await lists.add(list.id, title);
        toast(`Added to “${list.name}”`);
      }
    } catch (error) {
      lists.report(error);
    }
  };
  const open = useSheet();
  const { session } = useSession();
  const [text, setText] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const query = useDebounced(text.trim(), 350);
  const results = useSearch(query, tab);
  const people = results.data?.pages[0]?.people ?? [];
  // While adding to a list or a group, taps mean something else, so results stay a plain list.
  const browsing = tab === 'all' && !adding && !params.list && !params.group && !params.to;
  const match = browsing ? bestMatch(query, (results.data?.pages[0]?.items ?? []).filter((item) => 'type' in item)) : undefined;
  // Each suggestion costs a few requests, so wait until typing has really stopped.
  const settled = useDebounced(query, 600) === query;
  const matches = joinPages(results.data?.pages).filter((item) => item.id !== match?.id || !('type' in item));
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
          <Empty icon="movie-search-outline" title={list ? `Add to “${list.name}”` : group ? `Add to ${group.group.name}` : friend ? `Recommend to ${friend.name}` : adding ? 'Add a title' : 'Search everything'}
            body={list ? 'Find a movie or show, then tap it to add it. Tap again to take it out.' : group ? 'Find a movie or show, then tap it to share it with the group.' : friend ? 'Find a movie or show, then tap it.' : adding ? 'Find a movie or show, then add it to your watchlist or mark it watched.' : 'Look up a movie, a TV show, an actor or a director.'} />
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
          <View style={styles.chips}><Segments label="Show" options={tabs} value={tab} onChange={setTab} /></View>
          <View style={{ flex: 1 }} onTouchEnd={() => remember(query)}>
            <InfiniteList
              query={results}
              items={matches}
              renderItem={(item) => ('type' in item ? (
                <TitleRow title={item} onPress={list ? () => void toggle(item) : group ? () => void addToGroup(group.group, item) : friend ? () => open({ kind: 'recommend', title: item, to: friend.id }) : adding ? () => open({ kind: 'actions', title: item }) : undefined}
                  extra={list?.items.some((i) => i.title.id === item.id) ? <Txt variant="small" tone="success">In “{list.name}”</Txt>
                    : group?.titleIds.includes(item.id) ? <Txt variant="small" tone="success">Already shared</Txt> : undefined} onMenu={() => open({ kind: 'actions', title: item })} />
              ) : <PersonRow person={item} />)}
              header={match || people.length > 0 ? (
                <View style={styles.people}>
                  {match && (
                    <View style={styles.match}>
                      <TitleRow title={match} onMenu={() => open({ kind: 'actions', title: match })} />
                      {settled && <MoreLike key={match.id} title={match} />}
                      {(matches.length > 0 || people.length > 0) && <Txt variant="heading">More results</Txt>}
                    </View>
                  )}
                  {people.map((person) => <PersonRow key={person.id} person={person} />)}
                  {!match && browsing && settled && people[0] && <PersonTitles key={people[0].id} person={people[0]} />}
                </View>
              ) : undefined}
              empty={people.length > 0 ? <View /> : <Empty icon="magnify-close" title="No results" body={`Nothing matches “${query}”. Check the spelling or try fewer words.`} />}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  people: { gap: space.md, padding: 6 },
  match: { gap: space.lg },
  chips: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm },
  column: { width: '100%', maxWidth: PAGE, alignSelf: 'center', padding: space.lg },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recent: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
