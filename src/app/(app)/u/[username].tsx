import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon';
import { RecommendationCard } from '@/components/recommendations';
import { RatedTitle, SharedListCard } from '@/components/reviews';
import { goBack, Header, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { TitleRow } from '@/components/titles';
import { usePersonPage, useRecommendations, useSocialActions } from '@/features/social/api';
import { useFriendShares } from '@/features/social/reviews';
import { ReportSheet } from '@/features/safety/report';
import { firstName, type PersonPage } from '@/features/social/types';
import { joinFacts, longDate, timeAgo } from '@/features/titles/format';
import { problemOf } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { space } from '@/theme';

const FEW = 5;

export default function PersonScreen() {
  const { username = '' } = useLocalSearchParams<{ username: string }>();
  const page = usePersonPage(username);
  const [menu, setMenu] = useState(false);
  const canManage = page.data && page.data.state !== 'me';
  return (
    <Screen layout="text" header={<Header onBack={goBack} right={canManage && <IconButton name="dots-vertical" label="More options" onPress={() => setMenu(true)} />} />}>
      {page.isPending ? <Loading /> : page.data ? <Body page={page.data} /> : problemOf(page.error) === 'not_found' ? (
        <Empty icon="account-question-outline" title="Person not found" body="Check the username. They may also have hidden their profile." />
      ) : <ErrorState error={page.error} onRetry={() => void page.refetch()} />}
      {menu && page.data && <ManageSheet page={page.data} onClose={() => setMenu(false)} />}
    </Screen>
  );
}

function Body({ page }: { page: PersonPage }) {
  const { person, state } = page;
  const { connect, disconnect } = useSocialActions();
  const { busy, run } = useAction(() => '');
  const act = (action: () => Promise<unknown>) => () => void run(async () => { await action(); });
  const shares = useFriendShares(person.id, state === 'friends');
  const reviews = shares.data?.reviews ?? [];
  const [all, setAll] = useState(false);
  const received = (useRecommendations().data ?? []).filter((r) => r.sender.id === person.id && r.status !== 'dismissed');
  return (
    <>
      <View style={styles.top}>
        <Avatar name={person.name} path={person.photo_path} size={96} />
        <Txt variant="title" center>{person.name}</Txt>
        <Txt tone="muted">@{person.username}</Txt>
        {page.bio ? <Txt center>{page.bio}</Txt> : null}
        <Txt variant="small" tone="muted" center>
          {joinFacts([page.friendsSince && `Friends since ${longDate(page.friendsSince)}`, page.joinedAt && `Joined ${longDate(page.joinedAt)}`])}
        </Txt>
      </View>
      {state === 'me' && <Button kind="outline" icon="account-group-outline" label="Your friends" onPress={() => router.push('/friends')} />}
      {state === 'none' && <Button icon="account-plus-outline" label="Add friend" busy={busy} onPress={act(() => connect(person))} />}
      {state === 'sent' && (
        <>
          <Txt tone="muted" center>Waiting for {firstName(person)} to accept.</Txt>
          <Button kind="outline" label="Cancel request" busy={busy} onPress={act(() => disconnect(person, 'Request cancelled'))} />
        </>
      )}
      {state === 'received' && (
        <>
          <Txt tone="muted" center>{firstName(person)} wants to be friends.</Txt>
          <Button icon="check" label="Accept" busy={busy} onPress={act(() => connect(person))} />
          <Button kind="outline" label="Decline" disabled={busy} onPress={act(() => disconnect(person, 'Declined. They will not be told'))} />
        </>
      )}
      {state === 'friends' && (
        <>
          <Button icon="send" label={`Recommend something to ${firstName(person)}`} onPress={() => router.push({ pathname: '/search', params: { to: person.id } })} />
          <Txt variant="heading">Verdicts</Txt>
          {shares.isPending ? <Loading /> : !shares.data ? <ErrorState error={shares.error} onRetry={() => void shares.refetch()} />
            : reviews.length === 0 ? <Txt tone="muted">{firstName(person)} has not shared any yet.</Txt> : (
              <>
                {reviews.slice(0, all ? undefined : FEW).map((r) => <RatedTitle key={r.title.id} author={person} title={r.title} review={r.review} />)}
                {!all && reviews.length > FEW && <Button kind="link" label={`Show all ${reviews.length}`} onPress={() => setAll(true)} />}
              </>
            )}
          {shares.data && shares.data.lists.length > 0 && (
            <>
              <Txt variant="heading">Lists</Txt>
              {shares.data.lists.map((list) => <SharedListCard key={list.id} list={list} />)}
            </>
          )}
          <Txt variant="heading">They recommended</Txt>
          {received.length > 0 ? received.map((item) => <RecommendationCard key={item.id} item={item} />) : <Txt tone="muted">Nothing yet.</Txt>}
          <Txt variant="heading">You recommended</Txt>
          {page.sent.length > 0 ? page.sent.map((item) => (
            <TitleRow key={item.id} title={item.title} extra={
              <Txt variant="small" tone={item.watched ? 'success' : 'muted'}>{item.watched ? 'They watched it' : `Sent ${timeAgo(item.createdAt)}`}</Txt>
            } />
          )) : <Txt tone="muted">Nothing yet.</Txt>}
        </>
      )}
    </>
  );
}

function ManageSheet({ page, onClose }: { page: PersonPage; onClose: () => void }) {
  const { person, state } = page;
  const { disconnect, block } = useSocialActions();
  const [asking, setAsking] = useState<'remove' | 'block' | 'report' | null>(null);
  const { busy, run } = useAction(() => '');
  if (!asking) {
    return (
      <Sheet title={person.name} subtitle={`@${person.username}`} onClose={onClose}>
        {state === 'friends' && <Button kind="outline" icon="account-remove-outline" label="Remove friend" onPress={() => setAsking('remove')} />}
        <Button kind="outline" icon="account-cancel-outline" label="Block" onPress={() => setAsking('block')} />
        <Button kind="outline" icon="flag-outline" label="Report" onPress={() => setAsking('report')} />
      </Sheet>
    );
  }
  if (asking === 'report') return <ReportSheet target={{ kind: 'person', id: person.id }} person={person} onClose={onClose} onBlocked={goBack} />;
  const confirm = () => run(async () => {
    const done = asking === 'remove' ? await disconnect(person, `${person.name} removed`) : await block(person);
    onClose();
    if (done && asking === 'block') goBack();
  });
  return (
    <Sheet title={asking === 'remove' ? `Remove ${person.name}?` : `Block ${person.name}?`} onClose={onClose} footer={
      <>
        <Button label={asking === 'remove' ? 'Remove friend' : 'Block'} busy={busy} onPress={() => void confirm()} />
        <Button kind="link" label="Cancel" disabled={busy} onPress={onClose} />
      </>
    }>
      <Txt tone="muted">
        {asking === 'remove'
          ? 'You will no longer see each other’s verdicts and lists, or be able to recommend titles. They will not be told.'
          : 'You will stop being friends. They will not be able to find you, add you or recommend anything to you. They will not be told.'}
      </Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({ top: { alignItems: 'center', gap: space.sm, paddingVertical: space.md } });
