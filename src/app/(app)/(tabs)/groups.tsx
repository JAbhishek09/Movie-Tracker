import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { GroupCard, GroupPicture } from '@/components/groups';
import { SmallButton } from '@/components/person-rows';
import { Header, Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useGroupActions, useMyGroups } from '@/features/groups/api';
import { JoinSheet } from '@/features/groups/sheets';
import type { GroupInvite } from '@/features/groups/types';
import { joinFacts, plural } from '@/features/titles/format';
import { useLayout } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

export default function Groups() {
  const mine = useMyGroups();
  const { wide } = useLayout();
  const [joining, setJoining] = useState(false);
  const create = () => router.push('/group/new');
  const groups = mine.data?.groups ?? [];
  const invites = mine.data?.invites ?? [];
  return (
    <Screen inTabs layout="page" header={<Header title="Groups" subtitle="Your private movie circles" />}>
      {mine.isPending ? <Loading /> : !mine.data ? <ErrorState error={mine.error} onRetry={() => void mine.refetch()} /> : (
        <>
          {invites.length > 0 && <Txt variant="heading">Invitations</Txt>}
          {invites.map((invite) => <InviteRow key={invite.group.id} invite={invite} />)}
          {groups.length === 0 ? (
            <Empty icon="account-group-outline" title="Watch with your people" body="Create a private group and build a watchlist together."
              action={{ label: 'Create a group', onPress: create }} />
          ) : (
            <>
              <View style={styles.tools}><Button icon="plus" label="Create a group" onPress={create} /></View>
              <View style={wide ? styles.grid : { gap: space.md }}>
                {groups.map((item) => <View key={item.group.id} style={wide && styles.half}><GroupCard item={item} /></View>)}
              </View>
            </>
          )}
          <Button kind="link" icon="link-variant" label="Join with a link" onPress={() => setJoining(true)} />
        </>
      )}
      {joining && <JoinSheet onClose={() => setJoining(false)} />}
    </Screen>
  );
}

function InviteRow({ invite }: { invite: GroupInvite }) {
  const { answer } = useGroupActions();
  const [busy, setBusy] = useState(false);
  const act = (accept: boolean) => async () => {
    setBusy(true);
    const done = await answer(invite, accept);
    setBusy(false);
    if (done && accept) router.push({ pathname: '/group/[id]', params: { id: String(invite.group.id) } });
  };
  return (
    <View style={styles.invite}>
      <GroupPicture group={invite.group} size={52} />
      <View style={{ flex: 1, minWidth: 180 }}>
        <Txt variant="label" numberOfLines={1}>{invite.group.name}</Txt>
        <Txt variant="small" tone="muted">{joinFacts([`${invite.by.name} invited you`, plural(invite.group.members, 'member')])}</Txt>
      </View>
      <View style={styles.answers}>
        <SmallButton label="Accept" spoken={`Join ${invite.group.name}`} disabled={busy} onPress={() => void act(true)()} />
        <SmallButton quiet label="Decline" spoken={`Decline ${invite.group.name}`} disabled={busy} onPress={() => void act(false)()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  half: { width: '50%', padding: 6 },
  answers: { flexDirection: 'row', gap: space.sm },
  invite: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, padding: space.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.card,
  },
});
