import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { NavRow, Section } from '@/components/rows';
import { goBack, Header, Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { VerdictBar } from '@/components/verdict';
import { signOutOthers, useHasPassword, useStatus } from '@/features/account/api';
import { logOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { useCity } from '@/features/cinema/api';
import { cityLabel } from '@/features/cinema/cities';
import { CitySheet } from '@/features/cinema/city-sheet';
import { useLibrary } from '@/features/library/api';
import { statsOf } from '@/features/library/lists';
import { APP_NAME } from '@/lib/app';
import { env } from '@/lib/env';
import { useToast } from '@/lib/toast';
import { colors, radius, space } from '@/theme';

const to = (page: Href) => () => router.push(page);

export default function Settings() {
  const { profile, session } = useSession();
  const status = useStatus();
  const verdictCounts = statsOf(useLibrary().data ?? []).verdicts;
  const hasPassword = useHasPassword();
  const toast = useToast();
  const city = useCity().data;
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState<'out' | 'others' | null>(null);
  return (
    <Screen layout="text" header={<Header onBack={goBack} title="Settings" />}>
      <View style={styles.me}>
        <Avatar name={profile?.name} path={profile?.photo_path} size={64} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading" numberOfLines={1}>{profile?.name}</Txt>
          <Txt variant="small" tone="muted">@{profile?.username}</Txt>
          {profile?.bio ? <Txt variant="small" numberOfLines={2}>{profile.bio}</Txt> : null}
        </View>
      </View>
      {Object.values(verdictCounts).some((n) => n > 0) && (
        <View style={styles.verdicts}><Txt variant="heading">Your verdicts</Txt><VerdictBar counts={verdictCounts} /></View>
      )}
      {status?.admin && (
        <Section title="Running the app">
          <NavRow icon="shield-account-outline" label="Reports and feedback" count={status.waiting} onPress={to('/settings/review')} />
        </Section>
      )}
      <Section title="Account">
        <NavRow icon="account-edit-outline" label="Edit profile" onPress={to('/settings/profile')} />
        {hasPassword && env.emailCodes && <NavRow icon="email-outline" label="Email" detail={session?.user.email} onPress={to('/settings/email')} />}
        {hasPassword && <NavRow icon="lock-outline" label="Change password" onPress={to('/settings/password')} />}
        <NavRow icon="devices" label="Log out other devices" onPress={() => setAsking('others')} />
      </Section>
      <Section title="People">
        <NavRow icon="account-group-outline" label="Friends" onPress={to('/friends')} />
        <NavRow icon="account-cancel-outline" label="Blocked people" onPress={to('/blocked')} />
        <NavRow icon="flag-outline" label="My reports" onPress={to('/settings/reports')} />
      </Section>
      <Section title="App">
        <NavRow icon="bell-outline" label="Notifications" onPress={to('/settings/notifications')} />
        <NavRow icon="television-play" label="My services" onPress={to('/services')} />
        <NavRow icon="map-marker-outline" label="My city" detail={cityLabel(city ?? null) ?? 'For booking tickets'} onPress={() => setPicking(true)} />
      </Section>
      <Section title="Your data">
        <NavRow icon="download-outline" label="Download my data" onPress={to('/settings/download')} />
        <NavRow icon="delete-outline" label="Delete account" onPress={to('/settings/delete')} />
      </Section>
      <Section title="Help">
        <NavRow icon="help-circle-outline" label="Help and feedback" onPress={to('/settings/help')} />
        <NavRow icon="handshake-outline" label="Community rules" onPress={to('/rules')} />
        <NavRow icon="shield-lock-outline" label="Privacy Policy" onPress={to('/privacy')} />
        <NavRow icon="file-document-outline" label="Terms of Use" onPress={to('/terms')} />
        <NavRow icon="information-outline" label={`About ${APP_NAME}`} onPress={to('/about')} />
      </Section>
      <Section><NavRow icon="logout" label="Log Out" onPress={() => setAsking('out')} /></Section>
      {picking && <CitySheet onClose={() => setPicking(false)} />}
      {asking === 'out' && (
        <ConfirmSheet title="Log out of this device?" action="Log Out" onClose={() => setAsking(null)} onConfirm={logOut}>Your data stays safe in your account.</ConfirmSheet>
      )}
      {asking === 'others' && (
        <ConfirmSheet title="Log out other devices?" action="Log them out" onClose={() => setAsking(null)} onConfirm={async () => { await signOutOthers(); toast('Other devices are logged out'); }}>
          You stay logged in here. Other phones and browsers need your password again, within an hour at most.
        </ConfirmSheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  verdicts: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card },
  me: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card },
});
