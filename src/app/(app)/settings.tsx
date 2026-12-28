import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { logOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { colors, radius, space } from '@/theme';

export default function Settings() {
  const { profile, session } = useSession();
  const [asking, setAsking] = useState(false);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Settings" />}>
      <View style={styles.card}>
        <Avatar path={profile?.photo_path} size={64} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading" numberOfLines={1}>{profile?.name}</Txt>
          <Txt variant="small" tone="muted">@{profile?.username}</Txt>
          <Txt variant="small" tone="muted" numberOfLines={1}>{session?.user.email}</Txt>
        </View>
      </View>
      <Button kind="outline" icon="account-group-outline" label="Friends" onPress={() => router.push('/friends')} />
      <Button kind="outline" icon="television-play" label="My services" onPress={() => router.push('/services')} />
      <Button kind="outline" icon="information-outline" label="About Movie Tracker" onPress={() => router.push('/about')} />
      {asking ? (
        <View style={styles.confirm}>
          <Txt variant="heading">Log out of this phone?</Txt>
          <Txt tone="muted">Your data stays safe in your account.</Txt>
          <Button icon="logout" label="Log Out" onPress={() => void logOut()} />
          <Button kind="outline" label="Cancel" onPress={() => setAsking(false)} />
        </View>
      ) : (
        <Button kind="outline" icon="logout" label="Log Out" onPress={() => setAsking(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  confirm: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.card },
});
