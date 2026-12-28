import AsyncStorage from '@react-native-async-storage/async-storage';

import { problemOf } from './errors';

const PREFIX = 'cache.';

/** Small copies of a person's own data, so the app still opens and reads offline. */
export const cache = {
  async read<T>(key: string): Promise<T | null> {
    try {
      const saved = await AsyncStorage.getItem(PREFIX + key);
      return saved ? (JSON.parse(saved) as T) : null;
    } catch {
      return null;
    }
  },
  write(key: string, value: unknown) {
    AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => undefined);
  },
  /** Loads and keeps a copy. With no connection, answers from the copy. */
  async orSaved<T>(key: string, load: () => Promise<T>): Promise<T> {
    try {
      const value = await load();
      cache.write(key, value);
      return value;
    } catch (error) {
      const saved = problemOf(error) === 'offline' ? await cache.read<T>(key) : null;
      if (saved !== null) return saved;
      throw error;
    }
  },
  /** Called on log out, so the next person on this device finds nothing. */
  async clear() {
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
      await Promise.all(keys.map((key) => AsyncStorage.removeItem(key)));
    } catch {
      // Nothing to clear.
    }
  },
};
