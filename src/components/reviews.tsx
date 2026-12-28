import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Review, type SharedListInfo, useReviewActions } from '@/features/social/reviews';
import type { Person } from '@/features/social/types';
import type { Summary } from '@/features/titles/api';
import { joinFacts, plural, timeAgo } from '@/features/titles/format';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { AppPersonRow } from './person-rows';
import { Txt } from './text';
import { Poster, TitleRow } from './titles';
import { Stars, VerdictBadge } from './verdict';

export const openReview = (author: string, titleId: number) =>
  router.push({ pathname: '/review/[username]/[id]', params: { username: author, id: String(titleId) } });
const talk = (review: Review) =>
  joinFacts([review.likes > 0 ? plural(review.likes, 'like') : null, review.comments > 0 ? plural(review.comments, 'comment') : null]);

export function Verdicts({ review }: { review: Review }) {
  return (
    <View style={styles.line}>
      <VerdictBadge value={review.verdict} />
      {review.stars !== null && <Stars value={review.stars} />}
    </View>
  );
}

/** The verdict and the text. Spoilers stay hidden until tapped. */
export function ReviewBody({ review }: { review: Review }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <>
      <Verdicts review={review} />
      {review.review !== '' && (review.hasSpoiler && !revealed
        ? <Button kind="outline" icon="eye-off-outline" label="Show review (has spoilers)" onPress={() => setRevealed(true)} />
        : <Txt>{review.review}</Txt>)}
    </>
  );
}

export function LikeButton({ author, titleId, review }: { author: Person; titleId: number; review: Review }) {
  const { like } = useReviewActions();
  // Shows the new state at once, and settles on what the server says.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const on = wanted ?? review.liked;
  const count = review.likes + Number(on) - Number(review.liked);
  const press = async () => {
    setWanted(!review.liked);
    await like(author.id, titleId, !review.liked);
    setWanted(null);
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Like ${author.name}’s review, ${plural(count, 'like')}`} aria-selected={on} disabled={wanted !== null}
      onPress={() => void press()} style={styles.action}>
      <Icon name={on ? 'heart' : 'heart-outline'} size={20} color={on ? colors.accentText : colors.muted} />
      <Txt variant="small" tone={on ? 'accentText' : 'muted'}>{count > 0 ? count : 'Like'}</Txt>
    </Pressable>
  );
}

/** One friend's opinion, on a title's page. */
export function FriendReview({ person, review, title }: { person: Person; review: Review; title: Summary }) {
  return (
    <View style={styles.card}>
      <AppPersonRow person={person} detail={timeAgo(review.at)} />
      <ReviewBody review={review} />
      <View style={styles.actions}>
        <LikeButton author={person} titleId={title.id} review={review} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Comments on ${person.name}’s review, ${review.comments}`} onPress={() => openReview(person.username, title.id)} style={styles.action}>
          <Icon name="comment-outline" size={19} color={colors.muted} />
          <Txt variant="small" tone="muted">{review.comments > 0 ? review.comments : 'Comment'}</Txt>
        </Pressable>
      </View>
    </View>
  );
}

/** One title a friend has rated, on that friend's page. */
export function RatedTitle({ author, title, review }: { author: Person; title: Summary; review: Review }) {
  const activity = talk(review);
  return (
    <TitleRow title={title} onPress={() => openReview(author.username, title.id)} extra={
      <>
        <Verdicts review={review} />
        {review.review !== '' && <Txt variant="small" tone="muted" numberOfLines={2}>{review.hasSpoiler ? 'Review has spoilers' : `“${review.review}”`}</Txt>}
        {activity !== '' && <Txt variant="small" tone="muted">{activity}</Txt>}
      </>
    } />
  );
}

/** Under your own verdict: what friends made of it. */
export function MyReviewActivity({ review, username, titleId }: { review: Review; username: string; titleId: number }) {
  const activity = talk(review);
  return activity !== '' && <Button kind="outline" icon="comment-outline" label={activity} onPress={() => openReview(username, titleId)} />;
}

export function SharedListCard({ list }: { list: SharedListInfo }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`List: ${list.name}, ${plural(list.count, 'title')}`}
      onPress={() => router.push({ pathname: '/shared/[id]', params: { id: String(list.id) } })} style={[styles.card, styles.list]}>
      <View style={{ flexDirection: 'row', gap: 4 }}>{list.posters.map((path, i) => <Poster key={i} path={path} name="" width={44} />)}</View>
      <View style={{ flex: 1 }}>
        <Txt variant="label" numberOfLines={2}>{list.name}</Txt>
        <Txt variant="small" tone="muted">{plural(list.count, 'title')}</Txt>
      </View>
      <Icon name="chevron-right" color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  card: { gap: space.sm, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  list: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.lg },
  action: { minHeight: 44, minWidth: 64, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
