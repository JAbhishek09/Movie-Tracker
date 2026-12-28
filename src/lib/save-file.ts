import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Opens the phone's share sheet, where the file can be saved or sent. */
export async function saveFile(name: string, text: string, mimeType: string) {
  const folder = new Directory(Paths.cache, 'downloads');
  // Clears the last one, so old copies of personal data do not pile up.
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const file = new File(folder, name);
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
