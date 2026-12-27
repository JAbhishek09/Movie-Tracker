import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Field } from '@/components/field';
import { StepScreen } from '@/components/step-screen';
import { Txt } from '@/components/text';
import { saveProfile, usernameAvailable } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { cleanUsername, isUsername } from '@/features/auth/validation';
import { useStep } from '@/features/onboarding/use-step';
import { choosePhoto, uploadPhoto } from '@/features/people/api';
import { useDebounced } from '@/lib/use-debounced';
import { space } from '@/theme';

export default function ProfileStep() {
  const { profile } = useSession();
  const [name, setName] = useState(profile?.name ?? '');
  const [typed, setTyped] = useState(profile?.username ?? '');
  const [photo, setPhoto] = useState<string | null>(null);
  const { busy, error, setError, go, userId } = useStep('genres');

  const username = cleanUsername(typed);
  const settled = useDebounced(username, 400);
  const check = useQuery({
    queryKey: ['username', settled],
    enabled: isUsername(settled),
    queryFn: () => usernameAvailable(settled),
    staleTime: 0,
  });
  const checked = settled === username && check.data !== undefined && !check.isFetching;
  const available = checked && check.data === true;

  let usernameError: string | null = null;
  if (username && !isUsername(username) && (username.length >= 3 || /[^a-z0-9._]/.test(username))) {
    usernameError = 'Use 3–20 letters, numbers, dots or underscores.';
  } else if (checked && !available) usernameError = 'That username is taken.';
  else if (check.isError) usernameError = 'Could not check that username. Check your connection.';

  const pick = async () => {
    try {
      const uri = await choosePhoto();
      if (uri) setPhoto(uri);
    } catch {
      setError('Could not open that photo. Try another one.');
    }
  };

  const next = () =>
    go(async () => {
      const photo_path = photo ? await uploadPhoto(userId, photo) : undefined;
      await saveProfile(userId, { name: name.trim(), username, ...(photo_path && { photo_path }) });
      setPhoto(null);
    });

  return (
    <StepScreen step={4} busy={busy} error={error}
      action={{ label: 'Continue', disabled: !name.trim() || !available, onPress: () => void next() }}>
      <Txt variant="hero" center>Set up your <Txt variant="hero" tone="accentText">profile</Txt></Txt>
      <Txt center tone="muted">Tell us a bit about yourself so friends can find you.</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose a profile photo" onPress={() => void pick()} style={styles.photo}>
        <Avatar size={128} localUri={photo} path={profile?.photo_path} />
        <Txt variant="label" tone="accentText">{photo || profile?.photo_path ? 'Change photo' : 'Add photo (optional)'}</Txt>
      </Pressable>
      <Field label="Your name" icon="account-outline" placeholder="Your name" autoComplete="name" maxLength={50} value={name} onChangeText={setName} />
      <Field label="Username" icon="at" placeholder="username" autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={21}
        value={typed} onChangeText={setTyped} error={usernameError}
        hint={
          <Txt variant="small" tone={available ? 'success' : 'muted'} accessibilityLiveRegion="polite">
            {available ? 'Username available' : check.isFetching ? 'Checking…' : 'Friends use this to find you.'}
          </Txt>
        } />
    </StepScreen>
  );
}

const styles = StyleSheet.create({ photo: { alignSelf: 'center', alignItems: 'center', gap: space.sm, paddingVertical: space.sm } });
