import { Stack } from 'expo-router';
import { View } from 'react-native';

import { SideNav } from '@/components/side-nav';
import { useLayout } from '@/lib/use-layout';
import { colors } from '@/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function Layout() {
  const { wide } = useLayout();
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      {wide && <SideNav />}
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      </View>
    </View>
  );
}
