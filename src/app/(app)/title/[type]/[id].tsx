import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { FlatList, Share, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { IconButton } from '@/components/icon';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { imageUrl, Poster, Score, TitleCard } from '@/components/titles';
import { type Details, useSeason, useTitle } from '@/features/titles/api';
import { joinFacts, longDate, money, plural, runtime, years } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

export default function TitleScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const tmdbId = Number(id);
  if ((type !== 'movie' && type !== 'tv') || !Number.isInteger(tmdbId) || tmdbId < 1) {
    return <Screen header={<Header onBack={goBack} />}><Empty icon="movie-off-outline" title="Not found" body="This title does not exist." /></Screen>;
  }
  // The key resets the chosen season when moving to a similar title.
  return <TitleDetails key={`${type}-${tmdbId}`} type={type} tmdbId={tmdbId} />;
}

function TitleDetails({ type, tmdbId }: { type: 'movie' | 'tv'; tmdbId: number }) {
  const query = useTitle(type, tmdbId);
  const title = query.data;
  const share = () => {
    if (title) void Share.share({ message: `${joinFacts([title.name, years(title)])}\nhttps://www.themoviedb.org/${type}/${tmdbId}` }).catch(() => undefined);
  };
  return (
    <Screen header={<Header onBack={goBack} right={title && <IconButton name="share-variant-outline" label="Share" onPress={share} />} />}>
      {query.isPending ? <Loading /> : !title ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Body title={title} />
      )}
    </Screen>
  );
}

function Body({ title }: { title: Details }) {
  const isMovie = title.type === 'movie';
  const facts: [string, string | null][] = [
    [isMovie ? 'Director' : 'Created by', title.directors.join(', ') || null],
    ['Cast', title.cast.join(', ') || null],
    [isMovie ? 'Release' : 'First aired', longDate(title.releaseDate)],
    ['Language', title.language],
    ['Budget', money(title.budget)],
    ['Box office', money(title.boxOffice)],
  ];
  return (
    <>
      {title.backdropPath && (
        <View style={styles.backdrop} pointerEvents="none">
          <Image source={{ uri: imageUrl(title.backdropPath, 'w780') }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
          <LinearGradient colors={['rgba(5,6,8,0.35)', colors.background]} style={StyleSheet.absoluteFill} />
        </View>
      )}
      <View style={[styles.top, title.backdropPath && { marginTop: 110 }]}>
        <Poster path={title.posterPath} name={title.name} width={132} />
        <View style={styles.headline}>
          <Txt variant="title">{title.name}</Txt>
          <Txt variant="small" tone="muted">
            {joinFacts([
              years(title), runtime(title.runtime),
              !isMovie && title.seasons.length > 0 && plural(title.seasons.length, 'season'),
              !isMovie && title.episodeCount && plural(title.episodeCount, 'episode'),
            ].map((f) => f || null))}
          </Txt>
          <Txt variant="small" tone="muted">{title.genres.join(', ')}</Txt>
          <Score value={title.score} />
        </View>
      </View>
      {title.trailerKey && (
        <Button icon="play" label="Watch Trailer" onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${title.trailerKey}`)} />
      )}
      {title.overview !== '' && <Txt>{title.overview}</Txt>}
      {facts.some(([, value]) => value) && (
        <View style={styles.facts}>
          {facts.map(([label, value]) => value && (
            <View key={label} style={styles.fact}>
              <Txt variant="small" tone="muted" style={{ width: 92 }}>{label}</Txt>
              <Txt variant="small" style={{ flex: 1 }}>{value}</Txt>
            </View>
          ))}
        </View>
      )}
      {!isMovie && title.seasons.length > 0 && <Seasons title={title} />}
      {title.similar.length > 0 && (
        <>
          <Txt variant="heading">Similar titles</Txt>
          <FlatList
            horizontal
            data={title.similar}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <TitleCard title={item} width={112} />}
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
          />
        </>
      )}
    </>
  );
}

function Seasons({ title }: { title: Details }) {
  const [season, setSeason] = useState<number | undefined>(title.seasons[0]?.number);
  const episodes = useSeason(title.tmdbId, season);
  return (
    <View style={{ gap: space.md }}>
      <Txt variant="heading">Episodes</Txt>
      <View style={styles.bleed}>
        <ChipRow<number | undefined> label="Season" options={title.seasons.map((s) => ({ value: s.number, label: s.name }))} value={season} onChange={setSeason} />
      </View>
      {episodes.isPending ? <Loading /> : episodes.isError ? (
        <ErrorState error={episodes.error} onRetry={() => void episodes.refetch()} />
      ) : episodes.data.length === 0 ? (
        <Txt tone="muted">No episodes listed yet.</Txt>
      ) : (
        <View style={styles.facts}>
          {episodes.data.map((episode) => (
            <View key={episode.number} style={styles.episode}>
              <Txt variant="label" tone="muted" style={{ width: 28 }}>{episode.number}</Txt>
              <View style={{ flex: 1 }}>
                <Txt variant="label">{episode.name}</Txt>
                <Txt variant="small" tone="muted">{joinFacts([longDate(episode.airDate), runtime(episode.runtime)])}</Txt>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 230 },
  top: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-end' },
  headline: { flex: 1, gap: 6 },
  facts: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  fact: { flexDirection: 'row', gap: space.md },
  episode: { flexDirection: 'row', gap: space.sm },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
});
