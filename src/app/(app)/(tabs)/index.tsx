import { Link, router } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar } from '@/components/avatar';
import { IconButton } from '@/components/icon';
import { Header, Screen } from '@/components/screen';
import { Empty } from '@/components/state-view';
import { useSession } from '@/features/auth/session';
import { greeting } from '@/features/titles/format';

export default function Home() {
  const { profile } = useSession();
  return (
    <Screen
      inTabs
      header={
        <Header
          title={`${greeting(new Date().getHours())}, ${profile?.name?.split(' ')[0] ?? ''}`}
          subtitle="What are we watching next?"
          right={
            <>
              <IconButton name="magnify" label="Search" onPress={() => router.push('/search')} />
              <Link href="/settings" asChild>
                <Pressable accessibilityRole="button" accessibilityLabel="Settings"><Avatar path={profile?.photo_path} size={40} /></Pressable>
              </Link>
            </>
          }
        />
      }>
      <Empty
        icon="movie-open-star-outline"
        title="Nothing here yet"
        body="Recommendations from friends and your group activity will show up here. Until then, find something to watch."
        action={{ label: 'Discover movies', onPress: () => router.push('/discover') }}
      />
    </Screen>
  );
}
