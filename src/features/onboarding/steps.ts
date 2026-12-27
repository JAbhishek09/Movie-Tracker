import type { Step } from '@/features/auth/session';

/** One step count everywhere: value, age, sign up, profile, genres, taste, people, summary. */
export const ONBOARDING_STEPS = 8;

export const stepRoutes = {
  profile: '/onboarding/profile',
  genres: '/onboarding/genres',
  taste: '/onboarding/taste',
  people: '/onboarding/people',
  summary: '/onboarding/summary',
} as const satisfies Record<Exclude<Step, 'done'>, string>;
