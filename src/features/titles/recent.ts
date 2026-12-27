import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const LIMIT = 8;

export const addRecent = (list: string[], term: string) =>
  [term, ...list.filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, LIMIT);

/** Recent searches stay on this phone, separately for each account. */
export function useRecentSearches(userId: string) {
  const key = `recent-searches.${userId}`;
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((saved) => setRecent(saved ? (JSON.parse(saved) as string[]) : []))
      .catch(() => setRecent([]));
  }, [key]);

  const store = (next: string[]) => {
    setRecent(next);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
  };
  return { recent, remember: (term: string) => store(addRecent(recent, term)), clear: () => store([]) };
}
