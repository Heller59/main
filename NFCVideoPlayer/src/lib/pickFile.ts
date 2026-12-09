import * as DocumentPicker from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';

import { newId } from './config';

export type ImportedFile = {
  /** Name the file is stored under in app storage (unique, never reused). */
  fileName: string;
  /** The file's original name without its extension, e.g. "Clue 1 intro". */
  displayName: string;
};

/**
 * Opens the system file picker and copies the chosen file into `destDir`.
 *
 * Uses expo-document-picker because Android hands the app a content link
 * (e.g. "video:1000123"), and only the document picker reports the file's
 * real name. The file is copied straight from that link, without an extra
 * copy in the cache, which matters for large videos.
 *
 * Returns null if the user canceled.
 */
export async function pickAndCopy(
  mimeType: string,
  destDir: Directory,
  fallbackExt: string,
): Promise<ImportedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: mimeType, copyToCacheDirectory: false });
  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const match = /^(.*?)(\.[^.]+)?$/.exec(asset.name.trim());
  const displayName = match?.[1] || asset.name.trim();
  const ext = (match?.[2] || fallbackExt).toLowerCase();

  const fileName = `${newId()}${ext}`;
  await new File(asset.uri).copy(new File(destDir, fileName));
  return { fileName, displayName };
}
