export type Problem = 'offline' | 'not_found' | 'signed_out' | 'not_configured' | 'too_many' | 'words' | 'login_again' | 'server';

export class AppError extends Error {
  constructor(public problem: Problem) {
    super(problem);
    this.name = 'AppError';
  }
}

export function problemOf(error: unknown): Problem {
  if (error instanceof AppError) return error.problem;
  const { message = '', status, code } = (error ?? {}) as { message?: string; status?: number; code?: string };
  if (/network request failed|failed to fetch|load failed|network error/i.test(message)) return 'offline';
  if (status === 0) return 'offline';
  if (status === 401 || code === 'PGRST301' || code === 'PGRST303') return 'signed_out';
  if (status === 429 || code === 'P0429') return 'too_many';
  if (code === 'P0422') return 'words';
  if (code === 'P0401') return 'login_again';
  if (status === 404 || code === 'P0002') return 'not_found';
  return 'server';
}

export const problemText: Record<Problem, { title: string; body: string }> = {
  offline: { title: 'Unable to connect', body: 'Check your internet connection and try again.' },
  not_found: { title: 'Not found', body: 'This may have been removed or never existed.' },
  signed_out: { title: 'Please log in again', body: 'Your login has expired.' },
  not_configured: {
    title: 'Movie data is not set up yet',
    body: 'Add the TMDB token to Supabase. The steps are in docs/SETUP.md.',
  },
  too_many: { title: 'Slow down a little', body: 'Too many requests. Wait a minute and try again.' },
  words: { title: 'Please change the wording', body: 'It has a word that is not allowed here. Change it and try again.' },
  login_again: { title: 'Log in again first', body: 'Log out, log in, and try again within 10 minutes.' },
  server: { title: 'Something went wrong', body: 'The problem is on our side. Please try again.' },
};

/** Messages for login forms. Only sign-up with email codes off can reveal that an email is registered. */
export function authMessage(error: unknown): string {
  const { code = '', status } = (error ?? {}) as { code?: string; status?: number };
  switch (code) {
    case 'invalid_credentials':
      return 'That email and password do not match.';
    case 'email_not_confirmed':
      return 'Verify your email first.';
    case 'otp_expired':
      return 'That code is wrong or has expired.';
    case 'same_password':
      return 'Choose a password you have not used here before.';
    case 'weak_password':
      return 'That password is too weak. Follow the rules below.';
    case 'user_already_exists':
    case 'email_exists':
      return 'This email already has an account. Log in instead.';
    case 'email_address_not_authorized':
      return 'We cannot send a code to this email yet.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many tries. Wait a few minutes and try again.';
    case 'signup_disabled':
      return 'New sign-ups are closed right now.';
  }
  if (status === 429) return 'Too many tries. Wait a few minutes and try again.';
  // The email service refused the login or is down. Signing up works again once the owner fixes it.
  if (/error sending .*email/i.test((error as { message?: string } | null)?.message ?? '')) return 'We could not send your code right now. Please try again later.';
  return problemOf(error) === 'offline'
    ? 'No connection. Check your internet and try again.'
    : 'Something went wrong. Please try again.';
}

/** For forms that ask for the current password and then do something else. */
export function currentPasswordMessage(error: unknown): string {
  if ((error as { code?: string } | null)?.code === 'invalid_credentials') return 'That password is not right.';
  const problem = problemOf(error);
  return problem === 'server' && (error as { code?: string } | null)?.code ? authMessage(error) : problemText[problem].body;
}
