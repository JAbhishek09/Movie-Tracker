import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

import { pendingBirthDate } from './pending';

export type Step = 'profile' | 'genres' | 'taste' | 'people' | 'summary' | 'done';
export type Profile = {
  id: string;
  username: string | null;
  name: string | null;
  photo_path: string | null;
  bio: string;
  adult_confirmed_at: string | null;
  onboarding_step: Step;
};

type Value = {
  session: Session | null;
  profile: Profile | null;
  status: 'loading' | 'error' | 'signed-out' | 'onboarding' | 'ready';
  error: unknown;
  retry: () => void;
  /** True while a password is being reset, so the reset code does not open the app. */
  setRecovering: (value: boolean) => void;
};

const SessionContext = createContext<Value | null>(null);
export const profileKey = (userId: string | undefined) => ['profile', userId] as const;

async function loadProfile(userId: string): Promise<Profile> {
  const birthDate = pendingBirthDate.get();
  if (birthDate) {
    const { error } = await supabase.rpc('confirm_adult', { birth_date: birthDate });
    if (error) throw error;
    pendingBirthDate.set(null);
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, name, photo_path, bio, adult_confirmed_at, onboarding_step')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    // The account no longer exists on the server.
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error('Account not found');
  }
  return data as Profile;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restored, setRestored] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setRestored(true);
      if (event === 'SIGNED_OUT') queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const profile = useQuery({
    queryKey: profileKey(userId),
    queryFn: () => loadProfile(userId as string),
    enabled: Boolean(userId) && !recovering,
  });

  let status: Value['status'];
  if (!restored) status = 'loading';
  else if (!session || recovering) status = 'signed-out';
  else if (profile.data) {
    const done = profile.data.adult_confirmed_at && profile.data.onboarding_step === 'done';
    status = done ? 'ready' : 'onboarding';
  } else status = profile.isError ? 'error' : 'loading';

  return (
    <SessionContext
      value={{
        session,
        profile: profile.data ?? null,
        status,
        error: profile.error,
        retry: () => void profile.refetch(),
        setRecovering,
      }}>
      {children}
    </SessionContext>
  );
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession needs SessionProvider');
  return value;
}
