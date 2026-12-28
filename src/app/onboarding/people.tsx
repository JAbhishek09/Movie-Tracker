import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { StepScreen } from '@/components/step-screen';
import { Txt } from '@/components/text';
import { cleanUsername } from '@/features/auth/validation';
import { useSession } from '@/features/auth/session';
import { useStep } from '@/features/onboarding/use-step';
import { type AppPerson, myPeople, requestConnection, searchPeople } from '@/features/people/api';
import { inviteText } from '@/features/social/invite-link';
import { plural } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { shareText } from '@/lib/share';
import { useDebounced } from '@/lib/use-debounced';
import { colors, radius, space } from '@/theme';

const stateLabel = { sent: 'Requested', friends: 'Friends', received: 'Accept', none: 'Add' } as const;

export default function PeopleStep() {
  const { profile } = useSession();
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const term = useDebounced(cleanUsername(search), 400);
  const { busy, error, setError, go, back } = useStep('summary');

  const mine = useQuery({ queryKey: ['my-people'], queryFn: myPeople });
  const found = useQuery({ queryKey: ['people-search', term], enabled: term.length >= 3, queryFn: () => searchPeople(term) });
  const add = useMutation({
    mutationFn: (person: AppPerson) => requestConnection(person.id),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-people'] }),
      queryClient.invalidateQueries({ queryKey: ['people-search'] }),
    ]),
  });
  const people = mine.data ?? [];
  const suggestions = (found.data ?? []).filter((person) => !people.some((p) => p.id === person.id));

  const invite = async () => {
    try {
      const done = await shareText(inviteText(profile?.username ?? ''));
      setCopied(done === 'copied');
    } catch {
      setError('Could not open sharing on this device.');
    }
  };

  const row = (person: AppPerson) => {
    const canAdd = person.state === 'none' || person.state === 'received';
    return (
      <View key={person.id} style={styles.row}>
        <Avatar path={person.photo_path} />
        <View style={{ flex: 1 }}>
          <Txt variant="label" numberOfLines={1}>{person.name}</Txt>
          <Txt variant="small" tone="muted">@{person.username}</Txt>
        </View>
        {canAdd ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${stateLabel[person.state]} ${person.name}`}
            disabled={add.isPending} onPress={() => add.mutate(person)} style={styles.add}>
            <Txt variant="label" tone="accentText">{stateLabel[person.state]}</Txt>
          </Pressable>
        ) : (
          <View style={styles.state}>
            <Icon name="check-circle-outline" size={16} color={colors.muted} />
            <Txt variant="small" tone="muted">{stateLabel[person.state]}</Txt>
          </View>
        )}
      </View>
    );
  };

  return (
    <StepScreen step={7} onBack={() => back('taste')} busy={busy}
      error={error ?? (add.isError ? problemText[problemOf(add.error)].body : null)}
      note={plural(people.length, 'person', 'people')} onSkip={people.length === 0 ? () => void go() : undefined}
      action={{ label: 'Continue', onPress: () => void go() }}>
      <Txt variant="hero" center>Find your <Txt variant="hero" tone="accentText">people</Txt></Txt>
      <Txt center tone="muted">Add friends whose recommendations you trust.</Txt>
      <Field label="Search by username" hideLabel icon="at" placeholder="Search by username" autoCapitalize="none" autoCorrect={false}
        value={search} onChangeText={setSearch} onClear={() => setSearch('')} />
      {term.length >= 3 && (found.isPending ? <Loading /> : found.isError ? (
        <ErrorState error={found.error} onRetry={() => void found.refetch()} />
      ) : suggestions.length > 0 ? (
        <View style={styles.group}>{suggestions.map(row)}</View>
      ) : (
        <Txt center tone="muted">
          {found.data.length > 0 ? 'Everyone matching that is already in your list.' : `No one found for @${term}.`}
        </Txt>
      ))}
      <Txt variant="heading">Your people</Txt>
      {mine.isPending ? <Loading /> : mine.isError ? (
        <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />
      ) : people.length > 0 ? (
        <View style={styles.group}>{people.map(row)}</View>
      ) : (
        <Empty icon="account-group-outline" title="No one yet" body="Search for a friend above, or invite someone to join you." />
      )}
      <Button kind="outline" icon="account-plus-outline" label={copied ? 'Invite copied. Paste it to a friend' : 'Invite friends'} onPress={() => void invite()} />
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.md },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.md },
  add: { minHeight: 44, minWidth: 72, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
