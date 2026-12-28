import { Link, usePathname } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session';
import { useUnread } from '@/features/social/api';
import { SIDEBAR } from '@/lib/use-layout';
import { colors, radius, space } from '@/theme';

import { Avatar } from './avatar';
import { Badge } from './bell';
import { Brand } from './brand';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

const items = [
  { href: '/', label: 'Home', icon: 'home-outline', active: 'home' },
  { href: '/discover', label: 'Discover', icon: 'compass-outline', active: 'compass' },
  { href: '/search', label: 'Search', icon: 'magnify', active: 'magnify' },
  { href: '/friends', label: 'Friends', icon: 'account-heart-outline', active: 'account-heart' },
  { href: '/notifications', label: 'Notifications', icon: 'bell-outline', active: 'bell' },
  { href: '/groups', label: 'Groups', icon: 'account-group-outline', active: 'account-group' },
  { href: '/my-movies', label: 'My Movies', icon: 'bookmark-outline', active: 'bookmark' },
] as const satisfies readonly { href: string; label: string; icon: IconName; active: IconName }[];

/** Replaces the bottom tabs on wide screens. */
export function SideNav() {
  const path = usePathname();
  const { profile } = useSession();
  const unread = useUnread();
  return (
    <View role="navigation" aria-label="Main menu" style={styles.bar}>
      <View style={styles.brand}><Brand /></View>
      <ScrollView contentContainerStyle={{ gap: space.xs }}>
        {items.map((item) => {
          // Genre pages are part of Discover.
          const on = path === item.href || (item.href === '/discover' && path.startsWith('/genre'));
          return (
            <Link key={item.href} href={item.href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={item.href === '/notifications' && unread > 0 ? `${item.label}, ${unread} unread` : item.label} aria-current={on ? 'page' : undefined}
                style={on ? styles.itemOn : styles.item}>
                <Icon name={on ? item.active : item.icon} color={on ? colors.accentText : colors.muted} />
                <Txt variant="label" tone={on ? 'text' : 'muted'} style={{ flex: 1 }}>{item.label}</Txt>
                {item.href === '/notifications' && <Badge count={unread} />}
              </Pressable>
            </Link>
          );
        })}
      </ScrollView>
      <Link href="/settings" asChild>
        <Pressable accessibilityRole="link" accessibilityLabel="Settings" style={path === '/settings' ? styles.itemOn : styles.item}>
          <Avatar path={profile?.photo_path} size={36} />
          <View style={{ flex: 1 }}>
            <Txt variant="label" numberOfLines={1}>{profile?.name}</Txt>
            <Txt variant="small" tone="muted" numberOfLines={1}>@{profile?.username}</Txt>
          </View>
          <Icon name="cog-outline" size={20} color={colors.muted} />
        </Pressable>
      </Link>
    </View>
  );
}

const item = {
  minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md,
  paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.md,
} as const;
const styles = StyleSheet.create({
  bar: { width: SIDEBAR, padding: space.md, gap: space.lg, backgroundColor: colors.card, borderRightWidth: 1, borderRightColor: colors.border },
  brand: { flexDirection: 'row', paddingHorizontal: space.md, paddingVertical: space.md },
  item,
  itemOn: { ...item, backgroundColor: colors.accentDim },
});
