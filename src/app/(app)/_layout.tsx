import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { SideNav } from '@/components/side-nav';
import { Suspended } from '@/components/suspended';
import { useStatus } from '@/features/account/api';
import { SheetProvider } from '@/features/library/sheets';
import { takeInvite } from '@/features/social/invite';
import { ToastProvider } from '@/lib/toast';
import { useLayout } from '@/lib/use-layout';
import { colors } from '@/theme';

export { Crash as ErrorBoundary } from '@/components/crash';

export const unstable_settings = { anchor: '(tabs)' };

export default function Layout() {
  const { wide } = useLayout();
  const suspended = useStatus()?.suspended;
  const path = usePathname();
  useEffect(() => {
    // Someone who came from an invite link and had to sign up first.
    void takeInvite().then((page) => {
      if (page && !path.startsWith('/u/') && !path.startsWith('/join/')) router.push(page);
    });
    // Once, when the app opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (suspended) return <Suspended />;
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
