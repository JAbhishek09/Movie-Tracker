import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { logInWithGoogle } from '@/features/auth/api';
import { env } from '@/lib/env';
import { authMessage } from '@/lib/errors';
import { colors, space } from '@/theme';

import { Button } from './button';
import { Txt } from './text';

/** Hidden until Google login is set up, so there is never a button that fails. */
export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!env.googleLogin || Platform.OS === 'web') return null;

  const press = async () => {
    setBusy(true);
    setError(null);
    try {
      await logInWithGoogle();
    } catch (problem) {
      setError(authMessage(problem));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space.lg }}>
      <Button kind="outline" icon="google" label="Continue with Google" busy={busy} onPress={() => void press()} />
      {error && <Txt variant="small" tone="accentText" center>{error}</Txt>}
      <View style={styles.or}>
        <View style={styles.line} /><Txt variant="small" tone="muted">OR</Txt><View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
});
