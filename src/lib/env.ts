const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

export const env = {
  supabaseUrl: url,
  supabaseKey: key,
  isConfigured: /^https?:\/\//.test(url) && key.length > 0,
  googleLogin: process.env.EXPO_PUBLIC_GOOGLE_LOGIN === 'true',
  /** Password reset needs emailed codes, so it stays hidden until email sending is set up. */
  emailCodes: process.env.EXPO_PUBLIC_EMAIL_CODES === 'true',
};
