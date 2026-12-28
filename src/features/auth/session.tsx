import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import { cache } from '@/lib/cache';
import { env } from '@/lib/env';
import { problemOf } from '@/lib/errors';
import { libraryKey, profileKey } from '@/lib/keys';
import { queryClient } from '@/lib/query';
import { sessionStorage } from '@/lib/secure-session';
import { supabase } from '@/lib/supabase';

import { pendingBirthDate } from './pending';

export type Step = 'profile' | 'genres' | 'taste' | 'people' | 'summary' | 'done';
export type Profile = {
  id: string;
  username: string | null;
  name: string | null;
  photo_path: string | null;
  bio: string;
  /** Missing from copies saved by older versions. */
  visibility?: 'everyone' | 'connections' | 'only_me';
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

/**
 * A login lasts an hour and is then renewed online. When that is not possible, Supabase
 * reports nobody signed in but keeps the saved login, so use it to open the app offline.
 */
async function savedSession(): Promise<Session | null> {
  try {
    const key = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`;
    const saved = sessionStorage ? await sessionStorage.getItem(key) : window.localStorage.getItem(key);
    const session = saved ? (JSON.parse(saved) as Session) : null;
    return session?.user?.id ? session : null;
  } catch {
    return null;
  }
}

/**
 * Opens the app from what is saved on this device, without waiting for the network.
 * Fresh data then loads behind it. Skipped for anyone who has not finished onboarding.
 */
async function openFromSaved(): Promise<Session | null> {
  const session = await savedSession();
  if (!session) return null;
  const profile = await cache.read<Profile>(`profile.${session.user.id}`);
  if (!profile?.adult_confirmed_at || profile.onboarding_step !== 'done') return null;
  const library = await cache.read<unknown[]>(`library.${session.user.id}`);
  // updatedAt 0 marks both as old, so they are fetched again straight away.
  // Never replaces something newer that has already loaded.
  const seed = (key: readonly unknown[], data: unknown) => {
    if (data && !queryClient.getQueryData(key)) queryClient.setQueryData(key, data, { updatedAt: 0 });
  };
  seed(profileKey(session.user.id), profile);
  seed(libraryKey(session.user.id), library);
  return session;
}

async function loadProfile(userId: string): Promise<Profile> {
  try {
    const profile = await fetchProfile(userId);
    cache.write(`profile.${userId}`, profile);
    return profile;
  } catch (error) {
    const saved = problemOf(error) === 'offline' ? await cache.read<Profile>(`profile.${userId}`) : null;
    if (saved) return saved;
    throw error;
  }
}

async function fetchProfile(userId: string): Promise<Profile> {
  const birthDate = pendingBirthDate.get();
  if (birthDate) {
    const { error } = await supabase.rpc('confirm_adult', { birth_date: birthDate });
    if (error) throw error;
    pendingBirthDate.set(null);
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, name, photo_path, bio, visibility, adult_confirmed_at, onboarding_step')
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
    let answered = false;
    void openFromSaved().then((saved) => {
      if (!saved || answered) return;
      setSession(saved);
      setRestored(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION' && !next) {
        void savedSession().then((saved) => {
          setSession((current) => current ?? saved);
          setRestored(true);
        });
        return;
      }
      answered = true;
      setSession(next);
      setRestored(true);
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        void cache.clear();
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const profile = useQuery({
    queryKey: profileKey(userId),
    queryFn: () => loadProfile(userId as string),
    enabled: Boolean(userId) && !recovering,
    refetchOnReconnect: 'always',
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
