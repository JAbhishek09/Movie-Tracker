import { router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { useLayout } from '@/lib/use-layout';
import { colors, fonts } from '@/theme';

const icon = (name: IconName, active: IconName) =>
  function TabIcon({ focused, color }: { focused: boolean; color: unknown }) {
    return <Icon name={focused ? active : name} color={String(color)} size={25} />;
  };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        // The side menu takes over on wide screens.
        tabBarStyle: wide ? { display: 'none' } : {
          height: 60 + insets.bottom, paddingTop: 4, paddingBottom: insets.bottom + 4,
          backgroundColor: colors.card, borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('compass-outline', 'compass') }} />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Find a title',
          // Opens search for now. M2 turns this into "add to My Movies or a group".
          tabBarButton: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Find a movie or show" onPress={() => router.push('/search')} style={styles.slot}>
              <View style={styles.add}><Icon name="plus" size={28} color={colors.white} /></View>
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen name="groups" options={{ title: 'Groups', tabBarIcon: icon('account-group-outline', 'account-group') }} />
      <Tabs.Screen name="my-movies" options={{ title: 'My Movies', tabBarIcon: icon('bookmark-outline', 'bookmark') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
});
