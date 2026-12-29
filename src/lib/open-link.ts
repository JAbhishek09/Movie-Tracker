import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * Opens another app or site. Give it a promise when the address is still being looked up.
 * In a browser it uses a new tab, so this one stays where it is. The tab has to open
 * during the tap itself, or the browser blocks it as a pop-up.
 */
export async function openLink(url: string | Promise<string>) {
  if (Platform.OS !== 'web') return void (await Linking.openURL(await url));
  if (typeof url === 'string') return void window.open(url, '_blank', 'noopener');
  const tab = window.open('about:blank', '_blank');
  if (!tab) throw new Error('blocked');
  // The other site must not be able to reach back into this one.
  tab.opener = null;
  try {
    tab.location.replace(await url);
  } catch (error) {
    tab.close();
    throw error;
  }
}
