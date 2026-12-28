import { router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/button';
import { goBack, Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { Txt } from '@/components/text';
import { useSession } from '@/features/auth/session';
import { Bullets } from '@/features/legal/page';
import { deletion } from '@/features/legal/text';
import { APP_NAME, CONTACT_EMAIL } from '@/lib/app';

/** Google Play links here, so it has to make sense to someone who no longer has the app. */
export default function DeleteAccountInfo() {
  const { done } = useLocalSearchParams<{ done?: string }>();
  const { status } = useSession();
  if (done) {
    return (
      <Screen footer={<Button label="Done" onPress={() => router.replace('/')} />}>
        <Empty icon="check-circle-outline" title="Your account is deleted" body={`Thank you for trying ${APP_NAME}. You can come back with a new account at any time.`} />
      </Screen>
    );
  }
  return (
    <Screen layout="text" header={<Header onBack={goBack} title={`Delete your ${APP_NAME} account`} />}>
      <Txt variant="heading">How to do it</Txt>
      <Bullets items={['Log in here or in the app.', 'Open Settings, then Delete account.', 'Enter your password, type DELETE and confirm.']} />
      {status === 'ready' ? <Button label="Go to Delete account" onPress={() => router.push('/settings/delete')} />
        : <Button label="Log In" onPress={() => router.push('/auth/log-in')} />}
      <Txt variant="heading">What is erased, at once</Txt>
      <Bullets items={deletion.erased} />
      <Txt variant="heading">What stays</Txt>
      <Bullets items={deletion.stays} />
      <Txt variant="heading">Only some of it?</Txt>
      <Txt>You can also delete single reviews, notes, diary entries, lists and photos in the app and keep your account.</Txt>
      <Txt variant="heading">Cannot log in?</Txt>
      <Txt>Use “Forgot password?” on the login page, or write to {CONTACT_EMAIL} from the email address of the account.</Txt>
    </Screen>
  );
}
