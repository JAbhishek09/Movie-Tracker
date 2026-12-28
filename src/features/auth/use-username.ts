import { useQuery } from '@tanstack/react-query';

import { useDebounced } from '@/lib/use-debounced';

import { usernameAvailable } from './api';
import { cleanUsername, isUsername } from './validation';

/** Checks a username while it is being typed. The one they already have is always fine. */
export function useUsername(typed: string, current?: string | null) {
  const username = cleanUsername(typed);
  const settled = useDebounced(username, 400);
  const own = Boolean(current) && username === current;
  const check = useQuery({
    queryKey: ['username', settled],
    enabled: isUsername(settled) && settled !== current,
    queryFn: () => usernameAvailable(settled),
    staleTime: 0,
  });
  const checked = settled === username && check.data !== undefined && !check.isFetching;
  const available = own || (checked && check.data === true);

  let error: string | null = null;
  if (own) error = null;
  else if (username && !isUsername(username) && (username.length >= 3 || /[^a-z0-9._]/.test(username))) {
    error = 'Use 3–20 letters, numbers, dots or underscores.';
  } else if (checked && !available) error = 'That username is taken.';
  else if (check.isError) error = 'Could not check that username. Check your connection.';

  const hint = own ? 'Friends use this to find you.' : available ? 'Username available' : check.isFetching ? 'Checking…' : 'Friends use this to find you.';
  return { username, available, error, hint, isNew: available && !own };
}
