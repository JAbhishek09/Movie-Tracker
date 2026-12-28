import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useUnread } from '@/features/social/api';
import { plural } from '@/features/titles/format';
import { colors } from '@/theme';

import { IconButton } from './icon';
import { Txt } from './text';

export function Badge({ count }: { count: number }) {
  return count > 0 && <View style={styles.badge} aria-hidden><Txt style={styles.count} maxFontSizeMultiplier={1}>{count > 9 ? '9+' : count}</Txt></View>;
}

export function Bell() {
  const unread = useUnread();
  return (
    <View>
      <IconButton name="bell-outline" label={unread > 0 ? `Notifications, ${plural(unread, 'unread', 'unread')}` : 'Notifications'} onPress={() => router.push('/notifications')} />
      <View style={styles.corner} pointerEvents="none"><Badge count={unread} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute', top: 4, right: 2 },
  badge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  count: { fontSize: 11, lineHeight: 14 },
});
