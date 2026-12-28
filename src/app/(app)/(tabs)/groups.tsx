import { router } from 'expo-router';

import { Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';

export default function Groups() {
  return (
    <Screen inTabs layout="page" header={<Header title="Groups" subtitle="Your private movie circles" />}>
      <Empty
        icon="account-group-outline"
        title="No groups yet"
        body="Private groups are coming in a later update. For now, swap recommendations with friends."
        action={{ label: 'Your friends', onPress: () => router.push('/friends') }}
      />
    </Screen>
  );
}
