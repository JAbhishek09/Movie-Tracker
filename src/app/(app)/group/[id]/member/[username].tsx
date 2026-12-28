import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { GroupGate } from '@/components/group-gate';
import { EventRow } from '@/components/groups';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useSession } from '@/features/auth/session';
import { useGroupActions } from '@/features/groups/api';
import type { GroupPage } from '@/features/groups/types';
import { firstName } from '@/features/social/types';
import { joinFacts, longDate } from '@/features/titles/format';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

/** One member, and only what they did in this group. */
export default function MemberScreen() {
  return <GroupGate>{(page) => <Loaded page={page} />}</GroupGate>;
}

function Loaded({ page }: { page: GroupPage }) {
  const { username } = useLocalSearchParams<{ username: string }>();
  const me = useSession().session?.user.id;
  const { removeMember, handOver } = useGroupActions();
  const toast = useToast();
  const [asking, setAsking] = useState<'remove' | 'owner' | null>(null);
  const { group } = page;
  const member = page.members.find((m) => m.person.username === username);
  if (!member) {
    return <Screen layout="text" header={<Header onBack={goBack} title="Member" />}><Empty icon="account-off-outline" title="Not a member" body="They may have left the group." /></Screen>;
  }
  const { person, role } = member;
  const theirs = page.activity.filter((e) => e.person.id === person.id);
  const count = (kind: string) => String(theirs.filter((e) => e.kind === kind).length);
  const mayManage = page.role === 'owner' && person.id !== me;
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Member" subtitle={group.name} />}>
      <View style={styles.top}>
        <Avatar path={person.photo_path} size={88} />
        <Txt variant="title" center>{person.name}</Txt>
        <Txt variant="small" tone="muted">{joinFacts([role === 'owner' ? 'Owner' : 'Member', `Joined ${longDate(member.joinedAt)}`])}</Txt>
      </View>
      <View style={styles.stats}>
        {[[String(page.titles.filter((t) => t.addedBy?.id === person.id).length), 'Added'], [count('recommended'), 'Recommended'], [count('watched'), 'Watched']].map(([value, label]) => (
          <View key={label} style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
            <Txt variant="title">{value}</Txt>
            <Txt variant="small" tone="muted">{label}</Txt>
          </View>
        ))}
      </View>
      <Button kind="outline" icon="account-outline" label="See profile" onPress={() => router.push({ pathname: '/u/[username]', params: { username: person.username } })} />
      <Txt variant="heading">In this group</Txt>
      {theirs.length === 0 && <Txt tone="muted">Nothing yet.</Txt>}
      {theirs.slice(0, 50).map((event) => <EventRow key={`${event.kind}-${event.title?.id}`} event={event} me={me} />)}
      {mayManage && (
        <>
          <Txt variant="heading">Manage</Txt>
          <Button kind="outline" icon="crown-outline" label={`Make ${firstName(person)} the owner`} onPress={() => setAsking('owner')} />
          <Button kind="outline" icon="account-remove-outline" label="Remove from group" onPress={() => setAsking('remove')} />
        </>
      )}
      {asking === 'owner' && (
        <ConfirmSheet title={`Make ${person.name} the owner?`} action="Hand over" onClose={() => setAsking(null)}
          onConfirm={async () => { await handOver(group, member); toast(`${person.name} now owns ${group.name}`); }}>
          {`${firstName(person)} will run the group, and you will become a member. Only they can give it back.`}
        </ConfirmSheet>
      )}
      {asking === 'remove' && (
        <ConfirmSheet title={`Remove ${person.name}?`} action="Remove" onClose={() => setAsking(null)}
          onConfirm={async () => { await removeMember(group, member); toast(`${person.name} removed`); goBack(); }}>
          They lose access at once, and the invite link will not work for them. Titles they added stay. You can invite them back later.
        </ConfirmSheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  stats: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
});
