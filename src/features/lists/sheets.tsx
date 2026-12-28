import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChipRow } from '@/components/chips';
import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import type { Visibility } from '@/features/library/types';
import type { Summary } from '@/features/titles/api';
import { plural } from '@/features/titles/format';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, space } from '@/theme';

import { type CustomList, type ListItem, useListActions, useLists } from './api';

const messageFor = (error: unknown) => problemText[problemOf(error)].body;
const Problem = ({ text }: { text: string | null }) => text && <Txt variant="small" tone="accentText" center>{text}</Txt>;

/** Tick the lists a title belongs to, or start a new one with it. */
export function PickListsSheet({ title, onClose }: { title: Summary; onClose: () => void }) {
  const lists = useLists();
  const { saveList, add, remove } = useListActions();
  const [name, setName] = useState('');
  const { busy, error, run } = useAction(messageFor);
  const create = () => void run(async () => {
    const id = await saveList(name, '', 'only_me');
    setName('');
    await add(id, title);
  });
  return (
    <Sheet title="Add to a list" subtitle={title.name} onClose={onClose}
      footer={<><Problem text={error} /><Button label="Done" onPress={onClose} /></>}>
      {lists.isPending ? <Loading /> : !lists.data ? <ErrorState error={lists.error} onRetry={() => void lists.refetch()} /> : (
        <View>
          {lists.data.map((list) => {
            const item = list.items.find((i) => i.title.id === title.id);
            return (
              <Pressable key={list.id} accessibilityRole="checkbox" accessibilityLabel={list.name} aria-checked={Boolean(item)}
                disabled={busy} onPress={() => void run(() => (item ? remove(list, item) : add(list.id, title)))} style={[styles.row, busy && { opacity: 0.6 }]}>
                <Icon name={item ? 'checkbox-marked' : 'checkbox-blank-outline'} color={item ? colors.accentText : colors.muted} />
                <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>{list.name}</Txt>
                <Txt variant="small" tone="muted">{plural(list.items.length, 'title')}</Txt>
              </Pressable>
            );
          })}
        </View>
      )}
      <Field label="New list" placeholder="Rainy day movies" maxLength={60} value={name} onChangeText={setName} onSubmitEditing={() => { if (name.trim()) create(); }} />
      <Button kind="outline" icon="plus" label="Create and add" busy={busy} disabled={!name.trim()} onPress={create} />
    </Sheet>
  );
}

type EditProps = { list?: CustomList; onClose: () => void; onCreated?: (id: number) => void; onDeleted?: () => void };
export function EditListSheet({ list, onClose, onCreated, onDeleted }: EditProps) {
  const { saveList, deleteList } = useListActions();
  const [name, setName] = useState(list?.name ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [visibility, setVisibility] = useState<Visibility>(list?.visibility ?? 'only_me');
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction(messageFor);
  if (list && asking) {
    return (
      <Sheet title={`Delete “${list.name}”?`} onClose={onClose} footer={
        <>
          <Problem text={error} />
          <Button label="Delete list" busy={busy} onPress={() => void run(async () => { await deleteList(list); onClose(); onDeleted?.(); })} />
          <Button kind="link" label="Keep it" onPress={() => setAsking(false)} />
        </>
      }>
        <Txt tone="muted">This cannot be undone. The titles stay in your watchlist, diary and favorites.</Txt>
      </Sheet>
    );
  }
  return (
    <Sheet title={list ? 'Edit list' : 'New list'} onClose={onClose} footer={
      <>
        <Problem text={error} />
        <Button label={list ? 'Save' : 'Create list'} busy={busy} disabled={!name.trim()}
          onPress={() => void run(async () => { const id = await saveList(name, description, visibility, list?.id); onClose(); if (!list) onCreated?.(id); })} />
        {list && <Button kind="link" label="Delete this list" disabled={busy} onPress={() => setAsking(true)} />}
      </>
    }>
      <Field label="Name" placeholder="Rainy day movies" maxLength={60} value={name} onChangeText={setName} />
      <Field label="Description (optional)" multiline maxLength={300} value={description} onChangeText={setDescription} />
      <Txt variant="label">Who can see this list?</Txt>
      <ChipRow<Visibility> wrap label="Who can see it" value={visibility} onChange={setVisibility}
        options={[{ value: 'only_me', label: 'Only me' }, { value: 'friends', label: 'Friends' }]} />
      {visibility === 'friends' && <Txt variant="small" tone="muted">Friends can see the titles and your notes, but cannot change them.</Txt>}
    </Sheet>
  );
}

export function ListItemSheet({ list, item, onClose }: { list: CustomList; item: ListItem; onClose: () => void }) {
  const { saveNote, remove } = useListActions();
  const [note, setNote] = useState(item.note);
  const { busy, error, run } = useAction(messageFor);
  return (
    <Sheet title={item.title.name} subtitle={list.name} onClose={onClose} footer={
      <>
        <Problem text={error} />
        <Button label="Save" busy={busy} disabled={note.trim() === item.note} onPress={() => void run(async () => { await saveNote(list.id, item.title.id, note); onClose(); })} />
        <Button kind="link" label="Remove from this list" disabled={busy} onPress={() => void run(async () => { await remove(list, item); onClose(); })} />
      </>
    }>
      <Field label="Note (optional)" placeholder="Why is it on this list?" multiline maxLength={300} value={note} onChangeText={setNote} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
