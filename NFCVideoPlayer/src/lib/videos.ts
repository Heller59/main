import { Directory, File, Paths } from 'expo-file-system';

import { newId, type Video } from './config';

/** Imported videos live in the app's private storage, so they work offline. */
function videosDir(): Directory {
  const dir = new Directory(Paths.document, 'videos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function videoFile(video: Video): File {
  return new File(videosDir(), video.fileName);
}

export function videoUri(video: Video): string {
  return videoFile(video).uri;
}

export function videoExists(video: Video): boolean {
  return videoFile(video).exists;
}

export function videoSizeMb(video: Video): number | null {
  const file = videoFile(video);
  return file.exists ? file.size / (1024 * 1024) : null;
}

export function freeSpaceGb(): number {
  return Paths.availableDiskSpace / (1024 * 1024 * 1024);
}

/**
 * Opens the system file picker and copies the chosen video into app storage.
 * Returns null if the user canceled.
 */
export async function importVideo(): Promise<Video | null> {
  const picked = await File.pickFileAsync({ mimeTypes: 'video/*' });
  if (picked.canceled) return null;

  const source = picked.result;
  const id = newId();
  const ext = source.extension || '.mp4';
  const fileName = `${id}${ext.startsWith('.') ? ext : `.${ext}`}`;
  const dest = new File(videosDir(), fileName);
  await source.copy(dest);

  const baseName = source.name.replace(/\.[^.]+$/, '');
  return { id, name: baseName || 'Untitled video', fileName };
}

export function deleteVideoFile(video: Video): void {
  const file = videoFile(video);
  if (file.exists) file.delete();
}
