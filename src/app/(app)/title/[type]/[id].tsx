import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BookTickets } from '@/components/book-tickets';
import { Button } from '@/components/button';
import { Episodes } from '@/components/episodes';
import { IconButton } from '@/components/icon';
import { AppPersonRow, PeopleCard } from '@/components/person-rows';
import { FriendReview, MyReviewActivity } from '@/components/reviews';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { MakerNames, MoreFrom } from '@/components/suggestions';
import { Txt } from '@/components/text';
import { MyRecord, TitleActions } from '@/components/title-actions';
import { TitleShelf } from '@/components/title-grid';
import { imageUrl, Poster, Score } from '@/components/titles';
import { WhereToWatch } from '@/components/where-to-watch';
import { useSession } from '@/features/auth/session';
import { useSheet } from '@/features/library/sheets';
import { useRecommendations } from '@/features/social/api';
import { useOpinions } from '@/features/social/reviews';
import { sendersOf } from '@/features/social/types';
import { type Details, type Maker, useTitle } from '@/features/titles/api';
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
  const open = useSheet();
  const opinions = useOpinions(title.id).data;
  const { profile } = useSession();
  const senders = sendersOf(useRecommendations().data ?? [], title.id);
  const isMovie = title.type === 'movie';
  const intro = (
    <>
      <TitleActions title={title} />
      <View style={styles.pair}>
        {title.trailerKey && (
          <View style={{ flex: 1 }}><Button kind="outline" icon="play" label="Watch Trailer" onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${title.trailerKey}`)} /></View>
        )}
        <View style={{ flex: 1 }}><Button kind="outline" icon="send-outline" label="Recommend" onPress={() => open({ kind: 'recommend', title })} /></View>
      </View>
      {title.overview !== '' && <Txt>{title.overview}</Txt>}
    </>
  );
  const makers = title.makers ?? [];
  const named: Record<string, Maker[]> = { [isMovie ? 'Director' : 'Created by']: makers.filter((m) => m.role !== 'actor'), Cast: makers.filter((m) => m.role === 'actor') };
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
      {senders.length > 0 && (
        <>
          <Txt variant="heading">Recommended to you by</Txt>
          <PeopleCard>{senders.map((r) => <AppPersonRow key={r.id} person={r.sender} detail={r.note ? `“${r.note}”` : undefined} />)}</PeopleCard>
        </>
      )}
      {opinions && opinions.friends.length > 0 && (
        <>
          <Txt variant="heading">Friends’ verdicts</Txt>
          {opinions.friends.map(({ person, review }) => <FriendReview key={person.id} person={person} review={review} title={title} />)}
        </>
      )}
      <MyRecord title={title} />
      {opinions?.mine && profile?.username && <MyReviewActivity review={opinions.mine} username={profile.username} titleId={title.id} />}
      <BookTickets title={title} />
      <WhereToWatch title={title} />
      {facts.some(([, value]) => value) && (
        <View style={styles.facts}>
          {facts.map(([label, value]) => value && (
            <View key={label} style={styles.fact}>
              <Txt variant="small" tone="muted" style={{ width: 92 }}>{label}</Txt>
              {named[label]?.length ? <MakerNames makers={named[label]} /> : <Txt variant="small" style={{ flex: 1 }}>{value}</Txt>}
            </View>
          ))}
        </View>
      )}
      {!isMovie && title.seasons.length > 0 && <Episodes title={title} />}
      <MoreFrom title={title} />
      {title.similar.length > 0 && (
        <>
          <Txt variant="heading">Similar titles</Txt>
          <TitleShelf titles={title.similar} cardWidth={112} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' },
  introWide: { maxWidth: 640, gap: space.lg, alignItems: 'flex-start', paddingTop: space.sm },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 230 },
  top: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-end' },
  headline: { flex: 1, gap: 6 },
  facts: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  fact: { flexDirection: 'row', gap: space.md },
});
