import { router } from 'expo-router';

import { Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';

export default function MyMovies() {
  return (
    <Screen inTabs layout="page" header={<Header title="My Movies" subtitle="Your personal movie collection" />}>
      <Empty
        icon="bookmark-outline"
        title="Your list is on its way"
        body="Watchlist, watched and ratings arrive in the next update. The favorites you picked are already saved."
        action={{ label: 'Discover movies', onPress: () => router.push('/discover') }}
      />
    </Screen>
  );
}
