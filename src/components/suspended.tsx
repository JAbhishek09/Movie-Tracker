import { useState } from 'react';

import { DeleteForm, DownloadForm } from '@/features/account/data';
import { logOut } from '@/features/auth/api';
import { router } from 'expo-router';
import { APP_NAME, CONTACT_EMAIL } from '@/lib/app';

import { Button } from './button';
import { Header, Screen } from './screen';
import { Empty } from './state-view';
import { Txt } from './text';

/** All a suspended person can open. The database refuses everything else too. */
export function Suspended() {
  const [part, setPart] = useState<'download' | 'delete' | null>(null);
  if (part) {
    return (
      <Screen layout="text" header={<Header onBack={() => setPart(null)} title={part === 'download' ? 'Download my data' : 'Delete account'} />}>
        {part === 'download' ? <DownloadForm /> : (
          <>
            <Txt>Everything you saved is erased at once. This cannot be undone.</Txt>
            <DeleteForm />
          </>
        )}
      </Screen>
    );
  }
  return (
    <Screen layout="text">
      <Empty icon="account-lock-outline" title="Your account is suspended" body={`Someone reported you, and we found that it broke the ${APP_NAME} rules. If you think this is a mistake, write to ${CONTACT_EMAIL}.`} />
      <Button kind="outline" icon="handshake-outline" label="Read the rules" onPress={() => router.push('/rules')} />
      <Button kind="outline" icon="download-outline" label="Download my data" onPress={() => setPart('download')} />
      <Button kind="outline" icon="delete-outline" label="Delete account" onPress={() => setPart('delete')} />
      <Button kind="link" label="Log Out" onPress={() => void logOut()} />
    </Screen>
  );
}
