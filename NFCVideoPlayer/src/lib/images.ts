import { Directory, File, Paths } from 'expo-file-system';

import { pickAndCopy } from './pickFile';

/** Imported images (the tap screen image) live in the app's private storage. */
function imagesDir(): Directory {
  const dir = new Directory(Paths.document, 'images');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function imageUri(fileName: string): string {
  return new File(imagesDir(), fileName).uri;
}

export function imageExists(fileName: string | null): fileName is string {
  return !!fileName && new File(imagesDir(), fileName).exists;
}

/**
 * Opens the system file picker and copies the chosen image into app storage.
 * Each import gets a new file name, so the image cache never shows an old one.
 * Returns the stored file name, or null if the user canceled.
 */
export async function importImage(): Promise<string | null> {
  const imported = await pickAndCopy('image/*', imagesDir(), '.png');
  return imported?.fileName ?? null;
}

export function deleteImage(fileName: string | null): void {
  if (!fileName) return;
  const file = new File(imagesDir(), fileName);
  if (file.exists) file.delete();
}
