import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { AppPersonRow, PeopleCard, SmallButton } from '@/components/person-rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useSession } from '@/features/auth/session';
import { cleanUsername } from '@/features/auth/validation';
import { type AppPerson, searchPeople } from '@/features/people/api';
import { usePeople, useSocialActions } from '@/features/social/api';
import { inviteText } from '@/features/social/invite-link';
import { plural } from '@/features/titles/format';
import { shareText } from '@/lib/share';
import { useToast } from '@/lib/toast';
import { useDebounced } from '@/lib/use-debounced';

export default function Friends() {
  const { profile } = useSession();
  const people = usePeople();
  const { connect, disconnect } = useSocialActions();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const term = useDebounced(cleanUsername(search), 400);
  const found = useQuery({ queryKey: ['people-search', term], enabled: term.length >= 3, queryFn: () => searchPeople(term) });

  const act = async (person: AppPerson, action: () => Promise<unknown>) => {
    setBusy(person.id);
    await action();
    setBusy(null);
  };
  const invite = async () => {
    try {
      if ((await shareText(inviteText(profile?.username ?? ''))) === 'copied') toast('Invite copied. Paste it to a friend');
    } catch {
      // Closing the share sheet also ends up here, so there is nothing to report.
    }
  };
  const row = (person: AppPerson) => {
    const off = busy === person.id;
    return (
      <AppPersonRow key={person.id} person={person}>
        {person.state === 'none' && <SmallButton label="Add" spoken={`Add ${person.name}`} disabled={off} onPress={() => void act(person, () => connect(person))} />}
        {person.state === 'sent' && <SmallButton quiet label="Cancel" spoken={`Cancel request to ${person.name}`} disabled={off} onPress={() => void act(person, () => disconnect(person, 'Request cancelled'))} />}
        {person.state === 'received' && (
          <>
            <SmallButton label="Accept" spoken={`Accept ${person.name}`} disabled={off} onPress={() => void act(person, () => connect(person))} />
            <SmallButton quiet label="Decline" spoken={`Decline ${person.name}`} disabled={off} onPress={() => void act(person, () => disconnect(person, 'Declined. They will not be told'))} />
          </>
        )}
      </AppPersonRow>
    );
  };
  const inState = (state: AppPerson['state']) => (people.data ?? []).filter((p) => p.state === state);
  const received = inState('received');
  const sent = inState('sent');
  const friends = inState('friends').sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Friends" subtitle={people.data ? plural(friends.length, 'friend') : undefined} />}>
      <Field label="Search by username" hideLabel icon="at" placeholder="Search by username" autoCapitalize="none" autoCorrect={false}
        value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
      {term.length > 0 && term.length < 3 && <Txt variant="small" tone="muted">Type at least 3 letters.</Txt>}
      {term.length >= 3 && (found.isPending ? <Loading /> : found.isError ? <ErrorState error={found.error} onRetry={() => void found.refetch()} />
        : found.data.length > 0 ? <PeopleCard>{found.data.map(row)}</PeopleCard> : <Txt tone="muted" center>No one found for @{term}.</Txt>)}
      <Button kind="outline" icon="account-plus-outline" label="Invite a friend" onPress={() => void invite()} />
      {people.isPending ? <Loading /> : !people.data ? <ErrorState error={people.error} onRetry={() => void people.refetch()} /> : (
        <>
          {received.length > 0 && <><Txt variant="heading">Requests</Txt><PeopleCard>{received.map(row)}</PeopleCard></>}
          {friends.length > 0 && <><Txt variant="heading">Your friends</Txt><PeopleCard>{friends.map(row)}</PeopleCard></>}
          {sent.length > 0 && <><Txt variant="heading">Waiting for an answer</Txt><PeopleCard>{sent.map(row)}</PeopleCard></>}
          {people.data.length === 0 && <Empty icon="account-group-outline" title="No friends yet" body="Search for a username above, or invite someone to join you." />}
        </>
      )}
      <Button kind="link" label="Blocked people" onPress={() => router.push('/blocked')} />
    </Screen>
  );
}
