import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';

export default function NotFound() {
  return (
    <Screen>
      <Empty
        icon="movie-off-outline"
        title="Page not found"
        body="This link does not lead anywhere in the app."
        action={{ label: 'Go to Home', onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
