import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { IconButton } from '@/components/icon';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { MyRecord, TitleActions } from '@/components/title-actions';
import { TitleShelf } from '@/components/title-grid';
import { imageUrl, Poster, Score } from '@/components/titles';
import { type Details, useSeason, useTitle } from '@/features/titles/api';
import { joinFacts, longDate, money, plural, runtime, years } from '@/features/titles/format';
import { shareText } from '@/lib/share';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

export default function TitleScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const tmdbId = Number(id);
  if ((type !== 'movie' && type !== 'tv') || !Number.isInteger(tmdbId) || tmdbId < 1) {
    return <Screen layout="page" header={<Header onBack={goBack} />}><Empty icon="movie-off-outline" title="Not found" body="This title does not exist." /></Screen>;
  }
  // The key resets the chosen season when moving to a similar title.
  return <TitleDetails key={`${type}-${tmdbId}`} type={type} tmdbId={tmdbId} />;
}

function TitleDetails({ type, tmdbId }: { type: 'movie' | 'tv'; tmdbId: number }) {
  const query = useTitle(type, tmdbId);
  const title = query.data;
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (!title) return;
    try {
      const done = await shareText(`${joinFacts([title.name, years(title)])}\nhttps://www.themoviedb.org/${type}/${tmdbId}`);
      setCopied(done === 'copied');
    } catch {
      // Closing the share sheet also ends up here, so there is nothing to report.
    }
  };
  return (
    <Screen layout="page" header={<Header onBack={goBack} right={title && (
      <>
        {copied && <Txt variant="small" tone="success" accessibilityLiveRegion="polite">Link copied</Txt>}
        <IconButton name={copied ? 'check' : 'share-variant-outline'} label="Share" onPress={() => void share()} />
      </>
    )} />}>
      {query.isPending ? <Loading /> : !title ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Body title={title} />
      )}
    </Screen>
  );
}

function Body({ title }: { title: Details }) {
  const { wide } = useLayout();
  const isMovie = title.type === 'movie';
  const intro = (
    <>
      <TitleActions title={title} />
      {title.trailerKey && (
        <Button kind="outline" icon="play" label="Watch Trailer" onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${title.trailerKey}`)} />
      )}
      {title.overview !== '' && <Txt>{title.overview}</Txt>}
    </>
  );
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
        <View style={[styles.backdrop, wide && { height: 380 }]} pointerEvents="none">
          <Image source={{ uri: imageUrl(title.backdropPath, wide ? 'w1280' : 'w780') }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
          <LinearGradient colors={['rgba(5,6,8,0.35)', colors.background]} style={StyleSheet.absoluteFill} />
        </View>
      )}
      <View style={[styles.top, title.backdropPath && { marginTop: wide ? 150 : 110 }, wide && { gap: space.xxl }]}>
        <Poster path={title.posterPath} name={title.name} width={wide ? 230 : 132} />
        <View style={styles.headline}>
          <Txt variant={wide ? 'hero' : 'title'}>{title.name}</Txt>
          <Txt variant="small" tone="muted">
            {joinFacts([
              years(title), runtime(title.runtime),
              !isMovie && title.seasons.length > 0 && plural(title.seasons.length, 'season'),
              !isMovie && title.episodeCount && plural(title.episodeCount, 'episode'),
            ].map((f) => f || null))}
          </Txt>
          <Txt variant="small" tone="muted">{title.genres.join(', ')}</Txt>
          <Score value={title.score} />
          {wide && <View style={styles.introWide}>{intro}</View>}
        </View>
      </View>
      {!wide && intro}
      <MyRecord title={title} />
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
          <TitleShelf titles={title.similar} cardWidth={112} />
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
  introWide: { maxWidth: 640, gap: space.lg, alignItems: 'flex-start', paddingTop: space.sm },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 230 },
  top: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-end' },
  headline: { flex: 1, gap: 6 },
  facts: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  fact: { flexDirection: 'row', gap: space.md },
  episode: { flexDirection: 'row', gap: space.sm },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
});
