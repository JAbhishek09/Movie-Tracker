import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { env } from '@/lib/env';
import { profileKey } from '@/lib/keys';
import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

import type { Profile } from './session';

const clean = (email: string) => email.trim().toLowerCase();

/** Returns true when the account still needs its email verified. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({ email: clean(email), password });
  const taken = error?.code === 'user_already_exists' || error?.code === 'email_exists';
  // With codes on, a registered email gets the same answer as a new one. With codes off,
  // no email will ever come, so say what is wrong instead of asking for a code.
  if (error && !(taken && env.emailCodes)) throw error;
  return !data.session;
}

export async function logIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: clean(email), password });
  if (error) throw error;
}

export async function verifyCode(email: string, token: string, type: 'email' | 'recovery') {
  const { error } = await supabase.auth.verifyOtp({ email: clean(email), token, type });
  if (error) throw error;
}

export async function resendSignUpCode(email: string) {
  const { error } = await supabase.auth.resend({ email: clean(email), type: 'signup' });
  if (error) throw error;
}

export async function sendResetCode(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(clean(email));
  if (error) throw error;
}

/** Saves the new password and ends every login, on this phone and others. */
export async function finishReset(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'global' });
}

export async function logOut() {
  // Ends this phone's login even with no connection.
  await supabase.auth.signOut({ scope: 'local' });
}

/** Returns false when the person closes the Google window. */
export async function logInWithGoogle(): Promise<boolean> {
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const code = new URL(result.url).searchParams.get('code');
  if (!code) throw new Error('Google login did not finish');
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return true;
}

/** Returns false when the person is under 18; the server has then removed the account. */
export async function confirmAdult(userId: string, birthDate: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('confirm_adult', { birth_date: birthDate });
  if (error) throw error;
  if (data === true) await queryClient.invalidateQueries({ queryKey: profileKey(userId) });
  else await supabase.auth.signOut({ scope: 'local' });
  return data === true;
}

export async function saveProfile(
  userId: string,
  changes: Partial<Pick<Profile, 'name' | 'username' | 'photo_path' | 'onboarding_step' | 'bio' | 'visibility'>>,
) {
  const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
  if (error) throw error;
  queryClient.setQueryData<Profile>(profileKey(userId), (old) => (old ? { ...old, ...changes } : old));
}

export async function usernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('username_available', { wanted: username });
  if (error) throw error;
  return data === true;
}
