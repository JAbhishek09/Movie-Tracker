import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { problemOf, problemText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.wrap} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

type Action = { label: string; onPress: () => void };
export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: Action }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}><Icon name={icon} size={44} color={colors.accentText} /></View>
      <Txt variant="title" center>{title}</Txt>
      <Txt tone="muted" center>{body}</Txt>
      {action && <View style={styles.action}><Button label={action.label} onPress={action.onPress} /></View>}
    </View>
  );
}

const icons: Record<string, IconName> = { offline: 'wifi-off', not_found: 'movie-off-outline', not_configured: 'cog-outline' };
export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem = problemOf(error);
  return (
    <Empty
      icon={icons[problem] ?? 'alert-circle-outline'}
      title={problemText[problem].title}
      body={problemText[problem].body}
      action={problem === 'not_found' ? undefined : problem === 'signed_out' ? { label: 'Log In', onPress: () => void supabase.auth.signOut({ scope: 'local' }) } : { label: 'Try Again', onPress: onRetry }}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  icon: {
    width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  action: { width: '100%', maxWidth: 340, marginTop: space.md },
});
