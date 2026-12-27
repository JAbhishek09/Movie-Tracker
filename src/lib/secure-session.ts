import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// A login session is larger than one SecureStore entry should be, so it is
// split into numbered parts.
const PART = 1800;
const partKey = (key: string, index: number) => `${key}.${index}`;

async function countParts(key: string) {
  return Number((await SecureStore.getItemAsync(`${key}.count`)) ?? 0);
}

const phoneStorage = {
  async getItem(key: string) {
    const count = await countParts(key);
    if (count === 0) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(partKey(key, i))),
    );
    return parts.some((part) => part === null) ? null : parts.join('');
  },
  async setItem(key: string, value: string) {
    const before = await countParts(key);
    const count = Math.ceil(value.length / PART);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(partKey(key, i), value.slice(i * PART, (i + 1) * PART));
    }
    await SecureStore.setItemAsync(`${key}.count`, String(count));
    for (let i = count; i < before; i += 1) await SecureStore.deleteItemAsync(partKey(key, i));
  },
  async removeItem(key: string) {
    const count = await countParts(key);
    await SecureStore.deleteItemAsync(`${key}.count`);
    for (let i = 0; i < count; i += 1) await SecureStore.deleteItemAsync(partKey(key, i));
  },
};

/** Undefined on web, where Supabase uses the browser's own storage. */
export const sessionStorage = Platform.OS === 'web' ? undefined : phoneStorage;
