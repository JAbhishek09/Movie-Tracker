import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

import { invitedBy } from './invite-link';

const KEY = 'invite';

/**
 * Someone new has to sign up before the app can show who invited them, which can take
 * several visits. So the name is kept on this device until then. Runs once, at start.
 */
const saved = Linking.getInitialURL()
  .then(async (url) => {
    const username = invitedBy(url);
    if (username) await AsyncStorage.setItem(KEY, username);
  })
  .catch(() => undefined);

/** Returns the waiting invite once, then forgets it. */
export async function takeInvite(): Promise<string | null> {
  await saved;
  try {
    const username = await AsyncStorage.getItem(KEY);
    if (username) await AsyncStorage.removeItem(KEY);
    return username;
  } catch {
    return null;
  }
}
