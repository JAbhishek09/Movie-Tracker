import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { useLayout } from '@/lib/use-layout';
import { colors, fonts } from '@/theme';

const icon = (name: IconName, active: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={focused ? active : name} color={focused ? colors.accentText : colors.muted} size={25} />;
  };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
        tabBarItemStyle: { paddingVertical: 5 },
        // The side menu takes over on wide screens. On phones the menu floats, so posters show around it.
        tabBarStyle: wide ? { display: 'none' } : {
          position: 'absolute', bottom: Math.max(insets.bottom, 14), height: 66, marginHorizontal: 14, paddingTop: 0, paddingBottom: 0,
          borderRadius: 24, borderTopWidth: 0, backgroundColor: colors.border, elevation: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
        },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="discover" options={{ title: 'Search', tabBarIcon: icon('magnify', 'magnify') }} />
      <Tabs.Screen name="add" options={{ href: null }} />
      <Tabs.Screen name="groups" options={{ title: 'Groups', tabBarIcon: icon('account-group-outline', 'account-group') }} />
      <Tabs.Screen name="my-movies" options={{ title: 'My Movies', tabBarIcon: icon('bookmark-outline', 'bookmark') }} />
    </Tabs>
  );
}
