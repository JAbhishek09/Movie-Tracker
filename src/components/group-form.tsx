import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session';
import { useGroupActions } from '@/features/groups/api';
import { type Art, arts, type Group } from '@/features/groups/types';
import { choosePhoto, uploadPhoto } from '@/features/people/api';
import { problemOf, problemText } from '@/lib/errors';
import { useAction } from '@/lib/use-action';
import { colors, radius, space } from '@/theme';

import { Button } from './button';
import { Field } from './field';
import { GroupPicture } from './groups';
import { goBack, Header, Screen } from './screen';
import { Txt } from './text';

const messageFor = (error: unknown) =>
  (problemOf(error) === 'too_many' ? 'You are already in 20 groups, which is the most you can join.' : problemText[problemOf(error)].body);

/** Creates a group, or edits the one it is given. */
export function GroupForm({ group, onSaved }: { group?: Group; onSaved: (id: number) => void }) {
  const { session } = useSession();
  const { saveGroup } = useGroupActions();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [art, setArt] = useState<Art>(group?.art ?? 'popcorn');
  const [photo, setPhoto] = useState(group?.photoPath ?? null);
  const [chosen, setChosen] = useState<string | null>(null);
  const { busy, error, run } = useAction(messageFor);

  const choose = () => void run(async () => { const uri = await choosePhoto(); if (uri) setChosen(uri); });
  const save = () => void run(async () => {
    const path = chosen && session ? await uploadPhoto(session.user.id, chosen) : photo;
    onSaved(await saveGroup(name, description, art, path, group?.id));
  });
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={group ? 'Edit group' : 'Create a group'} subtitle={group ? undefined : 'Always private'} />}
      footer={
        <>
          {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
          <Button label={group ? 'Save' : 'Create group'} busy={busy} disabled={!name.trim()} onPress={save} />
        </>
      }>
      <View style={styles.top}>
        <GroupPicture group={{ art, photoPath: photo }} localUri={chosen} size={112} />
        <View style={{ flex: 1, gap: space.sm }}>
          <Button kind="outline" icon="image-outline" label="Use a photo" disabled={busy} onPress={choose} />
          {(chosen || photo) && <Button kind="link" label="Remove photo" onPress={() => { setChosen(null); setPhoto(null); }} />}
        </View>
      </View>
      <Txt variant="small" tone="muted">Or pick a picture</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel="Picture" style={styles.arts}>
        {arts.map((option) => {
          const on = !chosen && !photo && option.value === art;
          return (
            <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} aria-checked={on}
              onPress={() => { setArt(option.value); setChosen(null); setPhoto(null); }} style={[styles.art, on && { borderColor: colors.white }]}>
              <GroupPicture group={{ art: option.value, photoPath: null }} size={52} />
            </Pressable>
          );
        })}
      </View>
      <Field label="Group name" placeholder="Movie Night Crew" maxLength={30} value={name} onChangeText={setName}
        hint={<Txt variant="small" tone="muted">{name.length} of 30</Txt>} />
      <Field label="Description (optional)" placeholder="Good movies, great company" multiline maxLength={150} value={description} onChangeText={setDescription}
        hint={<Txt variant="small" tone="muted">{description.length} of 150</Txt>} />
      <Txt variant="small" tone="muted">Only people you invite can see this group. Members see what is shared here, and who watched it. Your diary and lists stay private.</Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  arts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  art: { padding: 3, borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent' },
});
