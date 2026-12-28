import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { GroupGate } from '@/components/group-gate';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { useGroupActions } from '@/features/groups/api';
import type { GroupPage } from '@/features/groups/types';
import { ReportButton } from '@/features/safety/report';
import { groupInviteText, groupLink } from '@/features/social/invite-link';
import { longDate } from '@/features/titles/format';
import { shareText } from '@/lib/share';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

export default function GroupSettings() {
  return <GroupGate>{(page) => <Loaded page={page} />}</GroupGate>;
}

type Ask = 'new' | 'off' | 'leave' | 'delete';
function Loaded({ page }: { page: GroupPage }) {
  const { group, code } = page;
  const owner = page.role === 'owner';
  const boss = page.members.find((m) => m.role === 'owner');
  const { setLink, leave, deleteGroup } = useGroupActions();
  const toast = useToast();
  const [asking, setAsking] = useState<Ask | null>(null);
  const go = (page: 'members' | 'edit') => () => router.push({ pathname: `/group/[id]/${page}`, params: { id: String(group.id) } });
  const share = async () => {
    try {
      if (code && (await shareText(groupInviteText(group.name, code))) === 'copied') toast('Link copied. Paste it to a friend');
    } catch {
      // Closing the share sheet also ends up here, so there is nothing to report.
    }
  };
  const close = () => setAsking(null);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Group settings" subtitle={group.name} />}>
      {owner && <Button kind="outline" icon="pencil-outline" label="Edit group" onPress={go('edit')} />}
      <Button kind="outline" icon="account-group-outline" label="Members" onPress={go('members')} />
      <View style={styles.card}>
        <Txt variant="heading">Invite link</Txt>
        {code ? (
          <>
            <Txt variant="small" tone="muted" selectable>{groupLink(code)}</Txt>
            <Txt variant="small" tone="muted">Anyone with this link can join.</Txt>
            <Button kind="outline" icon="share-variant-outline" label="Share link" onPress={() => void share()} />
          </>
        ) : <Txt tone="muted">The link is off. Members can still invite their friends inside the app.</Txt>}
        {owner && <Button kind="link" label={code ? 'Replace with a new link' : 'Turn on with a new link'} onPress={() => (code ? setAsking('new') : void setLink(group, 'new').catch(() => toast('Could not change the link. Try again.')))} />}
        {owner && code && <Button kind="link" label="Turn off the link" onPress={() => setAsking('off')} />}
      </View>
      <Txt variant="small" tone="muted">Created {longDate(group.createdAt)}</Txt>
      {owner ? (
        <View style={[styles.card, { borderColor: colors.accent }]}>
          <Txt variant="heading">Leaving</Txt>
          {page.members.length > 1 && (
            <>
              <Txt tone="muted">To leave, first make another member the owner.</Txt>
              <Button kind="outline" icon="crown-outline" label="Choose a new owner" onPress={go('members')} />
            </>
          )}
          <Button kind="outline" icon="delete-outline" label="Delete group" onPress={() => setAsking('delete')} />
        </View>
      ) : (
        <>
          <Button kind="outline" icon="logout" label="Leave group" onPress={() => setAsking('leave')} />
          {boss && <ReportButton row label="Report this group" target={{ kind: 'group', id: group.id }} person={boss.person} />}
        </>
      )}

      {asking === 'new' && <ConfirmSheet title="Make a new link?" action="Make a new link" onClose={close} onConfirm={async () => { await setLink(group, 'new'); toast('New link ready'); }}>The old link stops working. Members stay.</ConfirmSheet>}
      {asking === 'off' && <ConfirmSheet title="Turn off the link?" action="Turn off" onClose={close} onConfirm={async () => { await setLink(group, 'off'); toast('Link turned off'); }}>Nobody can join with it any more. Members stay.</ConfirmSheet>}
      {asking === 'leave' && (
        <ConfirmSheet title={`Leave ${group.name}?`} action="Leave" onClose={close} onConfirm={async () => { await leave(group); toast(`You left ${group.name}`); router.replace('/groups'); }}>
          You will no longer see this group. Titles you added stay. You need the link or an invitation to come back.
        </ConfirmSheet>
      )}
      {asking === 'delete' && (
        <ConfirmSheet title={`Delete ${group.name}?`} action="Delete for everyone" mustType={group.name} onClose={close}
          onConfirm={async (typed) => { await deleteGroup(group, typed); toast(`${group.name} deleted`); router.replace('/groups'); }}>
          The group, its watchlist and its activity are deleted for every member. This cannot be undone. Your own diary and watchlist are not affected.
        </ConfirmSheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
