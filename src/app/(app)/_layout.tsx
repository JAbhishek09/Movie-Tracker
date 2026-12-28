import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { SideNav } from '@/components/side-nav';
import { SheetProvider } from '@/features/library/sheets';
import { takeInvite } from '@/features/social/invite';
import { ToastProvider } from '@/lib/toast';
import { useLayout } from '@/lib/use-layout';
import { colors } from '@/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function Layout() {
  const { wide } = useLayout();
  const path = usePathname();
  useEffect(() => {
    // Someone who came from an invite link and had to sign up first.
    void takeInvite().then((username) => {
      if (username && !path.startsWith('/u/')) router.push({ pathname: '/u/[username]', params: { username } });
    });
    // Once, when the app opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <ToastProvider>
      <SheetProvider>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
          {wide && <SideNav />}
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
          </View>
        </View>
      </SheetProvider>
    </ToastProvider>
  );
}
