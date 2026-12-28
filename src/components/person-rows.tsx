import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Person } from '@/features/social/types';
import { colors, radius, space } from '@/theme';

import { Avatar } from './avatar';
import { Txt } from './text';

/** Someone who uses the app. The name opens their page; buttons go beside it. */
export function AppPersonRow({ person, detail, children }: { person: Person; detail?: string; children?: ReactNode }) {
  return (
    <View style={styles.row}>
      <Link href={{ pathname: '/u/[username]', params: { username: person.username } }} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={person.name} style={styles.main}>
          <Avatar path={person.photo_path} />
          <View style={{ flex: 1 }}>
            <Txt variant="label" numberOfLines={1}>{person.name}</Txt>
            <Txt variant="small" tone="muted" numberOfLines={1}>{detail ?? `@${person.username}`}</Txt>
          </View>
        </Pressable>
      </Link>
      {children}
    </View>
  );
}

type SmallProps = { label: string; spoken?: string; onPress: () => void; quiet?: boolean; disabled?: boolean };
export function SmallButton({ label, spoken, onPress, quiet, disabled }: SmallProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.small, quiet && { borderColor: colors.border }, (pressed || disabled) && { opacity: 0.5 }]}>
      <Txt variant="label" tone={quiet ? 'muted' : 'accentText'}>{label}</Txt>
    </Pressable>
  );
}

export const PeopleCard = ({ children }: { children: ReactNode }) => <View style={styles.card}>{children}</View>;

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.md },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  main: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md },
  small: { minHeight: 44, minWidth: 68, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
