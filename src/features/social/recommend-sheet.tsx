import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Chip } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import type { Summary } from '@/features/titles/api';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, space } from '@/theme';

import { usePeople, useSocialActions } from './api';
import { MAX_REASONS, type Reason, reasons } from './types';

const MAX_PEOPLE = 20;
const messageFor = (error: unknown) =>
  (problemOf(error) === 'too_many' ? 'That is the limit of 50 recommendations a day. Try again tomorrow.' : problemText[problemOf(error)].body);
const toggle = <T,>(list: T[], value: T, max: number) =>
  (list.includes(value) ? list.filter((v) => v !== value) : list.length < max ? [...list, value] : list);

export function RecommendSheet({ title, to, onClose }: { title: Summary; to?: string; onClose: () => void }) {
  const people = usePeople();
  const { recommend } = useSocialActions();
  const [picked, setPicked] = useState<string[]>(to ? [to] : []);
  const [why, setWhy] = useState<Reason[]>([]);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const { busy, error, run } = useAction(messageFor);
  const friends = (people.data ?? []).filter((p) => p.state === 'friends').sort((a, b) => a.name.localeCompare(b.name));
  const term = search.trim().toLowerCase();
  const shown = friends.filter((f) => f.name.toLowerCase().includes(term) || f.username.includes(term));
  // Someone who stopped being a friend meanwhile would make the whole send fail.
  const ready = picked.filter((id) => friends.some((f) => f.id === id));

  if (!people.data || friends.length === 0) {
    return (
      <Sheet title="Recommend" subtitle={title.name} onClose={onClose}>
        {people.isPending ? <Loading /> : !people.data ? <ErrorState error={people.error} onRetry={() => void people.refetch()} /> : (
          <Empty icon="account-heart-outline" title="Add a friend first" body="You can recommend titles to friends who accepted your request."
            action={{ label: 'Find friends', onPress: () => { onClose(); router.push('/friends'); } }} />
        )}
      </Sheet>
    );
  }
  return (
    <Sheet title="Recommend" subtitle={title.name} onClose={onClose}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button icon="send" label={ready.length > 1 ? `Send to ${ready.length} friends` : 'Send'} busy={busy} disabled={ready.length === 0}
            onPress={() => void run(async () => { await recommend(title, ready, note, why); onClose(); })} />
        </>
      }>
      <Txt variant="label">Who would like it?</Txt>
      {friends.length > 6 && <Field label="Search friends" hideLabel icon="magnify" placeholder="Search friends" autoCorrect={false} value={search} onChangeText={setSearch} onClear={() => setSearch('')} />}
      <View>
        {shown.map((friend) => {
          const on = ready.includes(friend.id);
          return (
            <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityLabel={friend.name} aria-checked={on}
              onPress={() => setPicked(toggle(ready, friend.id, MAX_PEOPLE))} style={styles.friend}>
              <Avatar path={friend.photo_path} size={38} />
              <View style={{ flex: 1 }}>
                <Txt variant="label" numberOfLines={1}>{friend.name}</Txt>
                <Txt variant="small" tone="muted">@{friend.username}</Txt>
              </View>
              <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} color={on ? colors.accentText : colors.muted} />
            </Pressable>
          );
        })}
        {shown.length === 0 && <Txt tone="muted">No friend has that name.</Txt>}
      </View>
      <Txt variant="label">Why? (optional, up to {MAX_REASONS})</Txt>
      <View style={styles.reasons}>
        {reasons.map((r) => <Chip key={r.value} label={r.label} selected={why.includes(r.value)} onPress={() => setWhy(toggle<Reason>(why, r.value, MAX_REASONS))} />)}
      </View>
      <Field label="Note (optional)" placeholder="You will love the ending" multiline maxLength={200} value={note} onChangeText={setNote}
        hint={<Txt variant="small" tone="muted">{note.length} of 200</Txt>} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  friend: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
