import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Chip } from '@/components/chips';
import { Field } from '@/components/field';
import { ChoiceRow, Section } from '@/components/rows';
import { goBack, Header, Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/state-view';
import { Txt } from '@/components/text';
import { removePhotoFile } from '@/features/account/api';
import { saveProfile } from '@/features/auth/api';
import { type Profile, useSession } from '@/features/auth/session';
import { useUsername } from '@/features/auth/use-username';
import { loadGenres, saveGenres } from '@/features/onboarding/api';
import { genres } from '@/features/onboarding/genres';
import { choosePhoto, uploadPhoto } from '@/features/people/api';
import { problemOf, problemText } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { useToast } from '@/lib/toast';
import { useAction } from '@/lib/use-action';
import { space } from '@/theme';

const messageFor = (error: unknown) => ((error as { code?: string }).code === '23505' ? 'That username is taken.' : problemText[problemOf(error)].body);

export default function EditProfile() {
  const { profile } = useSession();
  const saved = useQuery({ queryKey: ['my-genres'], queryFn: loadGenres });
  if (profile && saved.data) return <Form profile={profile} savedGenres={saved.data} />;
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Edit profile" />}>
      {saved.isError ? <ErrorState error={saved.error} onRetry={() => void saved.refetch()} /> : <Loading />}
    </Screen>
  );
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function Form({ profile, savedGenres }: { profile: Profile; savedGenres: string[] }) {
  const [name, setName] = useState(profile.name ?? '');
  const [typed, setTyped] = useState(profile.username ?? '');
  const [bio, setBio] = useState(profile.bio);
  const [photo, setPhoto] = useState(profile.photo_path);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picked, setPicked] = useState(savedGenres);
  const [hidden, setHidden] = useState(profile.visibility === 'only_me');
  const { username, available, error: usernameError, hint, isNew } = useUsername(typed, profile.username);
  const { busy, error, run, setError } = useAction(messageFor);
  const toast = useToast();

  const details = name.trim() !== profile.name || username !== profile.username || bio.trim() !== profile.bio || hidden !== (profile.visibility === 'only_me') || chosen !== null || photo !== profile.photo_path;
  const changed = details || !same(picked, savedGenres);

  const pick = async () => {
    try {
      const uri = await choosePhoto();
      if (uri) setChosen(uri);
    } catch {
      setError('Could not open that photo. Try another one.');
    }
  };
  const save = () => void run(async () => {
    if (details) {
      const path = chosen ? await uploadPhoto(profile.id, chosen) : photo;
      try {
        await saveProfile(profile.id, { name: name.trim(), username, bio: bio.trim(), photo_path: path, visibility: hidden ? 'only_me' : 'connections' });
      } catch (problem) {
        if (chosen && path) await removePhotoFile(path);
        throw problem;
      }
      if (profile.photo_path && profile.photo_path !== path) await removePhotoFile(profile.photo_path);
    }
    if (!same(picked, savedGenres)) {
      await saveGenres(picked);
      queryClient.setQueryData(['my-genres'], picked);
    }
    toast('Profile saved');
    goBack();
  });

  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Edit profile" />} footer={
      <>
        {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
        <Button label="Save" busy={busy} disabled={!changed || !name.trim() || !available} onPress={save} />
      </>
    }>
      <View style={styles.photo}>
        <Avatar path={photo} localUri={chosen} size={96} />
        <View style={{ flex: 1, gap: space.xs }}>
          <Button kind="outline" icon="image-outline" label={chosen || photo ? 'Change photo' : 'Add a photo'} disabled={busy} onPress={() => void pick()} />
          {(chosen || photo) && <Button kind="link" label="Remove photo" disabled={busy} onPress={() => { setChosen(null); setPhoto(null); }} />}
        </View>
      </View>
      <Field label="Your name" autoComplete="name" maxLength={50} value={name} onChangeText={setName} />
      <Field label="Username" icon="at" autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={21} value={typed} onChangeText={setTyped} error={usernameError}
        hint={<Txt variant="small" tone={isNew ? 'success' : 'muted'} accessibilityLiveRegion="polite">{hint}</Txt>} />
      {username !== profile.username && <Txt variant="small" tone="muted">Links to your old username will stop working.</Txt>}
      <Field label="About you (optional)" placeholder="What do you love watching?" multiline maxLength={150} value={bio} onChangeText={setBio}
        hint={<Txt variant="small" tone="muted">Friends see this. {bio.length} of 150</Txt>} />
      <Txt variant="heading">Favourite genres</Txt>
      <View style={styles.genres}>
        {genres.map((g) => (
          <Chip key={g.slug} label={g.label} selected={picked.includes(g.slug)} onPress={() => setPicked(picked.includes(g.slug) ? picked.filter((s) => s !== g.slug) : [...picked, g.slug])} />
        ))}
      </View>
      <Section title="Who can find you">
        <ChoiceRow role="radio" label="People who know your username" detail="They see your name and photo, and can send a friend request." on={!hidden} onPress={() => setHidden(false)} />
        <ChoiceRow role="radio" label="Nobody" detail="Your friends stay, but no one new can find or add you." on={hidden} onPress={() => setHidden(true)} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
