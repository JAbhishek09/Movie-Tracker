import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { GroupPicture } from '@/components/groups';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { usePeople } from '@/features/social/api';
import { groupCode, groupInviteText } from '@/features/social/invite-link';
import type { Summary } from '@/features/titles/api';
import { problemOf, problemText } from '@/lib/errors';
import { shareText } from '@/lib/share';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';
import { colors, space } from '@/theme';

import { useGroupActions, useMyGroups } from './api';
import type { GroupPage } from './types';

const messageFor = (error: unknown) => problemText[problemOf(error)].body;

/** Shares one title with any of your groups. */
export function PickGroupsSheet({ title, onClose }: { title: Summary; onClose: () => void }) {
  const mine = useMyGroups();
  const { add } = useGroupActions();
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Add to a group" subtitle={title.name} onClose={onClose} footer={<Button label="Done" onPress={onClose} />}>
      {mine.isPending ? <Loading /> : !mine.data ? <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />
        : mine.data.groups.length === 0 ? (
          <Empty icon="account-group-outline" title="No groups yet" body="Create a private group, then share titles with it."
            action={{ label: 'Create a group', onPress: () => { onClose(); router.push('/group/new'); } }} />
        ) : mine.data.groups.map(({ group, titleIds }) => {
          const shared = titleIds.includes(title.id);
          return (
            <Pressable key={group.id} accessibilityRole="checkbox" accessibilityLabel={group.name} aria-checked={shared} disabled={shared || busy}
              onPress={() => { setBusy(true); void add(group, title).finally(() => setBusy(false)); }} style={[styles.row, busy && { opacity: 0.6 }]}>
              <GroupPicture group={group} size={42} />
              <View style={{ flex: 1 }}>
                <Txt variant="label" numberOfLines={1}>{group.name}</Txt>
                {shared && <Txt variant="small" tone="muted">Already shared</Txt>}
              </View>
              <Icon name={shared ? 'checkbox-marked' : 'checkbox-blank-outline'} color={shared ? colors.accentText : colors.muted} />
            </Pressable>
          );
        })}
    </Sheet>
  );
}

/** The link for anyone, and invitations inside the app for friends. */
export function InviteSheet({ page, onClose }: { page: GroupPage; onClose: () => void }) {
  const { group, code, members } = page;
  const people = usePeople();
  const { invite } = useGroupActions();
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const { busy, error, run } = useAction(messageFor);
  const friends = (people.data ?? []).filter((p) => p.state === 'friends' && !members.some((m) => m.person.id === p.id));
  const share = async () => {
    try {
      if (code && (await shareText(groupInviteText(group.name, code))) === 'copied') toast('Link copied. Paste it to a friend');
    } catch {
      // Closing the share sheet also ends up here, so there is nothing to report.
    }
  };
  return (
    <Sheet title="Invite people" subtitle={group.name} onClose={onClose} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        {friends.length > 0 && <Button label={picked.length > 1 ? `Invite ${picked.length} friends` : 'Invite'} busy={busy} disabled={picked.length === 0}
          onPress={() => void run(async () => { await invite(group, picked); onClose(); })} />}
      </>
    }>
      {code ? (
        <>
          <Button kind="outline" icon="link-variant" label="Share invite link" onPress={() => void share()} />
          <Txt variant="small" tone="muted">Anyone with the link can join, so send it only to people you trust.</Txt>
        </>
      ) : <Txt tone="muted">The owner turned the invite link off. You can still invite friends below.</Txt>}
      <Txt variant="label">Invite friends</Txt>
      {people.isPending ? <Loading /> : friends.length === 0 ? <Txt tone="muted">All your friends are here already, or you have not added any yet.</Txt> : friends.map((friend) => {
        const on = picked.includes(friend.id);
        return (
          <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityLabel={friend.name} aria-checked={on}
            onPress={() => setPicked(on ? picked.filter((id) => id !== friend.id) : [...picked, friend.id])} style={styles.row}>
            <Avatar name={friend.name} path={friend.photo_path} size={38} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>{friend.name}</Txt>
            <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} color={on ? colors.accentText : colors.muted} />
          </Pressable>
        );
      })}
    </Sheet>
  );
}

export function JoinSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const code = groupCode(text);
  return (
    <Sheet title="Join with a link" onClose={onClose} footer={
      <Button label="Continue" disabled={!code} onPress={() => { onClose(); router.push({ pathname: '/join/[code]', params: { code: code ?? '' } }); }} />
    }>
      <Field label="Invite link" placeholder="Paste the link here" autoCapitalize="none" autoCorrect={false} value={text} onChangeText={setText}
        error={text.trim() !== '' && !code ? 'That does not look like a group link.' : null} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: space.md } });
