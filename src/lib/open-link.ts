import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/** Opens another app or site. In a browser it uses a new tab, so this one stays where it is. */
export async function openLink(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else await Linking.openURL(url);
}
