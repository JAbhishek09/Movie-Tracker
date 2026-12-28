import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

import { invitedTo } from './invite-link';

const KEY = 'invite';

/**
 * Someone new has to sign up before the app can show who or what they were invited to,
 * which can take several visits. So the page is kept on this device until then. Runs once, at start.
 */
const saved = Linking.getInitialURL()
  .then(async (url) => {
    const page = invitedTo(url);
    if (page) await AsyncStorage.setItem(KEY, page);
  })
  .catch(() => undefined);

/** Returns the waiting invitation once, then forgets it. */
export async function takeInvite() {
  await saved;
  try {
    const page = await AsyncStorage.getItem(KEY);
    if (page) await AsyncStorage.removeItem(KEY);
    // Checked again, because an older version saved it differently.
    return invitedTo(page);
  } catch {
    return null;
  }
}
