import { Stack } from 'expo-router';
import { View } from 'react-native';

import { SideNav } from '@/components/side-nav';
import { SheetProvider } from '@/features/library/sheets';
import { ToastProvider } from '@/lib/toast';
import { useLayout } from '@/lib/use-layout';
import { colors } from '@/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function Layout() {
  const { wide } = useLayout();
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
