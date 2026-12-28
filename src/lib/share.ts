import { Platform, Share } from 'react-native';

/** Opens the share sheet. Desktop browsers often have none, so there it copies the text. */
export async function shareText(message: string): Promise<'shared' | 'copied'> {
  if (Platform.OS === 'web' && typeof navigator.share !== 'function') {
    await navigator.clipboard.writeText(message);
    return 'copied';
  }
  await Share.share({ message });
  return 'shared';
}
