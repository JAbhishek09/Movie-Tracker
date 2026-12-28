import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { IconButton } from '@/components/icon';
import { AppPersonRow } from '@/components/person-rows';
import { LikeButton, ReviewBody } from '@/components/reviews';
import { goBack, Header, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleRow } from '@/components/titles';
import { useSession } from '@/features/auth/session';
import { useSheet } from '@/features/library/sheets';
import { ReportButton } from '@/features/safety/report';
import { type Comment, type ReviewPage, useReviewActions, useReviewPage } from '@/features/social/reviews';
import { firstName } from '@/features/social/types';
import { plural, timeAgo } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, radius, space } from '@/theme';

const messageFor = (error: unknown) => problemText[problemOf(error)].body;

export default function ReviewScreen() {
  const { username = '', id } = useLocalSearchParams<{ username: string; id: string }>();
  const page = useReviewPage(username, Number(id));
  if (page.data) return <Loaded page={page.data} />;
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Review" />}>
      {page.isPending ? <Loading /> : problemOf(page.error) === 'not_found'
        ? <Empty icon="comment-off-outline" title="Review not found" body="It may have been removed, or it is no longer shared with you." />
        : <ErrorState error={page.error} onRetry={() => void page.refetch()} />}
    </Screen>
  );
}

function Loaded({ page }: { page: ReviewPage }) {
  const { author, title, review, mine, likedBy, comments } = page;
  const open = useSheet();
  const me = useSession().session?.user.id;
  const { comment, deleteComment } = useReviewActions();
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const { busy, error, run } = useAction(messageFor);
  const hidden = page.visibility === 'only_me';
  const send = () => void run(async () => {
    if (!text.trim()) return;
    await comment(author.id, title.id, text);
    setText('');
  });
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={mine ? 'Your review' : `${firstName(author)}’s review`}
      right={!mine && <ReportButton label="Report this review" target={{ kind: 'review', id: author.id, titleId: title.id }} person={author} onBlocked={goBack} />} />}
      footer={hidden ? undefined : (
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <View style={styles.write}>
            <View style={{ flex: 1 }}>
              <Field label="Write a comment" hideLabel placeholder={mine ? 'Reply to your friends' : 'Write a comment'} maxLength={300} value={text} onChangeText={setText}
                returnKeyType="send" submitBehavior="submit" onSubmitEditing={send} />
            </View>
            <View style={(busy || !text.trim()) && { opacity: 0.4 }}><IconButton name="send" label="Send comment" color={colors.accentText} onPress={send} /></View>
          </View>
        </>
      )}>
      <TitleRow title={title} />
      <View style={styles.card}>
        <AppPersonRow person={author} detail={timeAgo(review.at)} />
        <ReviewBody review={review} />
        {!mine && <LikeButton author={author} titleId={title.id} review={review} />}
        {mine && <Button kind="outline" icon="pencil-outline" label="Edit verdict" onPress={() => open({ kind: 'rate', title })} />}
      </View>
      {hidden && <Txt tone="muted">Only you can see this review. Set it to “Friends” to hear what they think.</Txt>}
      {likedBy.length > 0 && <Txt variant="small" tone="muted">Liked by {likedBy.slice(0, 5).map((p) => p.name).join(', ')}{likedBy.length > 5 ? ` and ${likedBy.length - 5} more` : ''}</Txt>}
      {!hidden && <Txt variant="heading">{comments.length > 0 ? plural(comments.length, 'comment') : 'No comments yet'}</Txt>}
      {comments.map((item) => (
        <View key={item.id} style={styles.comment}>
          <AppPersonRow person={item.person} detail={timeAgo(item.createdAt)}>
            {item.person.id !== me && <ReportButton label={`Report comment by ${item.person.name}`} target={{ kind: 'comment', id: item.id }} person={item.person} />}
            {item.canDelete && <IconButton name="delete-outline" label={`Delete comment by ${item.person.name}`} color={colors.muted} onPress={() => setDeleting(item)} />}
          </AppPersonRow>
          <Txt>{item.body}</Txt>
        </View>
      ))}
      {!hidden && <Txt variant="small" tone="muted">{mine ? 'Your' : `${firstName(author)}’s`} friends can see these comments.</Txt>}
      {deleting && <DeleteSheet comment={deleting} onDelete={() => deleteComment(deleting.id)} onClose={() => setDeleting(null)} />}
    </Screen>
  );
}

function DeleteSheet({ comment, onDelete, onClose }: { comment: Comment; onDelete: () => Promise<void>; onClose: () => void }) {
  const { busy, error, run } = useAction(messageFor);
  return (
    <Sheet title="Delete this comment?" onClose={onClose} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        <Button label="Delete" busy={busy} onPress={() => void run(async () => { await onDelete(); onClose(); })} />
        <Button kind="link" label="Cancel" disabled={busy} onPress={onClose} />
      </>
    }>
      <Txt tone="muted">“{comment.body}”</Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  comment: { gap: 2, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  write: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
