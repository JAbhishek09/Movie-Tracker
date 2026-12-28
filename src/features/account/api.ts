import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { AppError } from '@/lib/errors';
import { queryClient } from '@/lib/query';
import { call, supabase } from '@/lib/supabase';

import type { MyData } from './export';

export type Topic = 'friends' | 'recommendations' | 'reviews' | 'groups';
export type Status = { suspended: boolean; admin: boolean; waiting: number };

const statusKey = (userId: string | undefined) => ['status', userId] as const;
/** Whether this account is suspended or runs the app. The database checks both again every time. */
export function useStatus() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: statusKey(userId),
    enabled: Boolean(userId),
    refetchInterval: 5 * 60 * 1000,
    queryFn: () => call<Status>('my_status'),
  }).data;
}
export const refreshStatus = () => queryClient.invalidateQueries({ queryKey: ['status'] });

/** False for someone who only ever used Google. */
export const useHasPassword = () => {
  const providers = useSession().session?.user.app_metadata.providers as string[] | undefined;
  return providers?.includes('email') ?? true;
};

/** Logs in again, which the server then accepts as proof for the next 10 minutes. */
export async function confirmPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function changePassword(email: string, current: string, next: string) {
  await confirmPassword(email, current);
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) throw error;
  await signOutOthers();
}

export async function signOutOthers() {
  const { error } = await supabase.auth.signOut({ scope: 'others' });
  if (error) throw error;
}

/** Sends one code to the old address and one to the new. The email changes after both. */
export async function startEmailChange(email: string, password: string, next: string) {
  await confirmPassword(email, password);
  const { error } = await supabase.auth.updateUser({ email: next.trim().toLowerCase() });
  if (error) throw error;
}
export async function confirmEmailCode(address: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email: address.trim().toLowerCase(), token, type: 'email_change' });
  if (error) throw error;
}

export function useMuted() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['muted', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('muted').eq('id', userId as string).maybeSingle();
      if (error) throw error;
      return (data?.muted ?? []) as Topic[];
    },
  });
}
export async function saveMuted(userId: string, muted: Topic[]) {
  const { error } = await supabase.from('profiles').update({ muted }).eq('id', userId);
  if (error) throw error;
  queryClient.setQueryData(['muted', userId], muted);
}

export const loadMyData = () => call<MyData>('export_my_data');

/** Everything goes at once, and cannot be brought back. */
export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('account', { body: { action: 'delete' } });
  if (!error) return;
  if (error instanceof FunctionsFetchError) throw new AppError('offline');
  if (error instanceof FunctionsHttpError) {
    const { code } = (await (error.context as Response).json().catch(() => ({}))) as { code?: string };
    if (code === 'login_again') throw new AppError('login_again');
  }
  throw new AppError('server');
}

export async function removePhotoFile(path: string) {
  // The profile no longer points at it, so a failure here changes nothing for the person.
  await supabase.storage.from('avatars').remove([path]).catch(() => undefined);
}
