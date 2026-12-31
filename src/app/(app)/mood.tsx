import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Ambient } from '@/components/ambient';
import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { ChoiceRow } from '@/components/rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { Poster, Score } from '@/components/titles';
import { WatchButton } from '@/components/where-to-watch';
import { useLibrary, useLibraryActions } from '@/features/library/api';
import { useMyServices } from '@/features/services/api';
import { isDone } from '@/features/suggestions/pick';
import { type Page, type Summary, tmdb } from '@/features/titles/api';
import { joinFacts } from '@/features/titles/format';
import { space } from '@/theme';

type Mood = 'thrilled' | 'happy' | 'emotional' | 'scared' | 'inspired' | 'anything';
type Time = 'short' | 'long' | 'series';
type Company = 'alone' | 'friends' | 'family';
const moods: { value: Mood; label: string }[] = [
  { value: 'thrilled', label: 'Thrilled' }, { value: 'happy', label: 'Happy' }, { value: 'emotional', label: 'Emotional' },
  { value: 'scared', label: 'Scared' }, { value: 'inspired', label: 'Inspired' }, { value: 'anything', label: 'Anything' },
];
const times: { value: Time; label: string }[] = [{ value: 'short', label: 'Under 2 hours' }, { value: 'long', label: 'A long movie' }, { value: 'series', label: 'A web series' }];
const companies: { value: Company; label: string }[] = [{ value: 'alone', label: 'Alone' }, { value: 'friends', label: 'Friends' }, { value: 'family', label: 'Family' }];

const shuffled = <T,>(list: T[]) => {
  const left = [...list];
  return list.map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0] as T);
};

export default function MoodScreen() {
  const [mood, setMood] = useState<Mood>('thrilled');
  const [time, setTime] = useState<Time>('long');
  const [company, setCompany] = useState<Company>('friends');
  const [onMine, setOnMine] = useState(true);
  const mine = useMyServices().data;
  const services = (mine && mine.services[mine.country]) ?? [];
  const library = useLibrary().data ?? [];
  const { setWatchlist } = useLibraryActions();
  const [cards, setCards] = useState<Summary[] | null>(null);
  const [at, setAt] = useState(0);

  const ask = useMutation({
    mutationFn: async () => {
      const seen = new Set(library.filter(isDone).map((item) => item.id));
      const body = { action: 'mood', mood, time, company, country: mine?.country ?? 'IN', services: onMine ? services : [] };
      const found: Summary[] = [];
      // Usually one page is enough. A second helps people who have seen a lot.
      for (let page = 1; page <= 2 && found.length < 5; page += 1) {
        const result = await tmdb<Page<Summary>>({ ...body, page });
        found.push(...result.items.filter((t) => !seen.has(t.id)));
        if (page >= result.totalPages) break;
      }
      return shuffled(found);
    },
    onSuccess: (found) => { setCards(found); setAt(0); },
  });
  const title = cards?.[at];

  if (cards) {
    return (
      <Screen layout="text" behind={title && <Ambient path={title.posterPath} />} header={<Header onBack={() => setCards(null)} />}
        footer={title && (
          <>
            <WatchButton key={title.id} title={title} />
            <View style={styles.pair}>
              <View style={{ flex: 1 }}><Button kind="outline" icon="bookmark-outline" label="Save" onPress={() => void setWatchlist(title, true)} /></View>
              <View style={{ flex: 1 }}><Button kind="outline" icon="shuffle-variant" label="Another one" onPress={() => (at + 1 < cards.length ? setAt(at + 1) : ask.mutate())} busy={ask.isPending} /></View>
            </View>
          </>
        )}>
        {!title ? <Empty icon="movie-search-outline" title="Nothing fits all that" body="Try another mood, or turn off “Only on my services”." action={{ label: 'Change my answers', onPress: () => setCards(null) }} /> : (
          <View style={styles.answer}>
            <Txt variant="display" center>Yeh dekho</Txt>
            <Pressable accessibilityRole="link" accessibilityLabel={title.name} onPress={() => router.push({ pathname: '/title/[type]/[id]', params: { type: title.type, id: String(title.tmdbId) } })}>
              <Poster rounded path={title.posterPath} name={title.name} width={220} />
            </Pressable>
            <Txt variant="title" center>{title.name}</Txt>
            <Txt center tone="muted">{joinFacts([title.type === 'tv' ? 'Web series' : null, title.year, title.genres.slice(0, 2).join(', ')])}</Txt>
            <Score value={title.score} />
            <Txt center numberOfLines={4}>{title.overview}</Txt>
          </View>
        )}
      </Screen>
    );
  }
  return (
    <Screen layout="text" header={<Header onBack={goBack} />} footer={<Button icon="dice-5-outline" label="Show me one" busy={ask.isPending} disabled={!mine} onPress={() => ask.mutate()} />}>
      <Txt variant="display" style={styles.question}>Kya mood hai?</Txt>
      {ask.isError ? <ErrorState error={ask.error} onRetry={() => ask.mutate()} /> : ask.isPending ? <Loading label="Finding one" /> : (
        <>
          <View style={styles.block}><Txt variant="heading">I want to feel</Txt><ChipRow wrap label="I want to feel" options={moods} value={mood} onChange={setMood} /></View>
          <View style={styles.block}><Txt variant="heading">I have time for</Txt><ChipRow wrap label="I have time for" options={times} value={time} onChange={setTime} /></View>
          <View style={styles.block}><Txt variant="heading">Watching with</Txt><ChipRow wrap label="Watching with" options={companies} value={company} onChange={setCompany} /></View>
          {services.length > 0 && <ChoiceRow role="switch" label="Only on my services" detail="The ones you chose in Settings" on={onMine} onPress={() => setOnMine(!onMine)} />}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 54, lineHeight: 56 },
  block: { gap: space.md },
  answer: { alignItems: 'center', gap: space.md },
  pair: { flexDirection: 'row', gap: space.sm },
});
