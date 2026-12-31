import { BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display';
import {
  Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, useFonts,
} from '@expo-google-fonts/figtree';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import '@/global.css';
// Reads an invite link at start, before signing in changes the address.
import '@/features/social/invite';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/state-view';
import { logOut } from '@/features/auth/api';
import { SessionProvider, useSession } from '@/features/auth/session';
import { env } from '@/lib/env';
import { queryClient } from '@/lib/query';
import { colors } from '@/theme';

export { Crash as ErrorBoundary } from '@/components/crash';

void SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, primary: colors.cream, border: colors.border },
};

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, BigShouldersDisplay_800ExtraBold });
  const fontsReady = loaded || Boolean(fontError);

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      {env.isConfigured ? (
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <Routes />
          </SessionProvider>
        </QueryClientProvider>
      ) : (
        <Screen>
          <Empty
            icon="cog-outline"
            title="Connect Supabase first"
            body="Copy .env.example to .env, add your project URL and publishable key, then restart. The steps are in docs/SETUP.md."
          />
        </Screen>
      )}
    </ThemeProvider>
  );
}

function Routes() {
  const { status, error, retry } = useSession();
  if (status === 'loading') return <Screen layout="page"><Loading label="Opening Kya Dekhu" /></Screen>;
  if (status === 'error') {
    return (
      <Screen layout="text" footer={<Button kind="link" label="Log out" onPress={() => void logOut()} />}>
        <ErrorState error={error} onRetry={retry} />
      </Screen>
    );
  }
  // Where a page that is not allowed right now leads, for example the login page after logging in.
  const home = status === 'ready' ? '/' : status === 'onboarding' ? '/onboarding' : '/auth';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={status === 'ready'} redirectTo={home}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'onboarding'} redirectTo={home}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signed-out'} redirectTo={home}>
        <Stack.Screen name="auth" />
      </Stack.Protected>
      {/* Open to everyone. App stores and new people need them. */}
      <Stack.Screen name="privacy" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="rules" />
      <Stack.Screen name="delete-account" />
    </Stack>
  );
}
