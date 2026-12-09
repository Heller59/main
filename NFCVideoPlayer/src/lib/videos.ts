import { Directory, File, Paths } from 'expo-file-system';

import { DEFAULT_PICTURE_SECONDS, newId, type Video } from './config';
import { pickAndCopy } from './pickFile';

/** Imported videos and pictures live in the app's private storage, so they work offline. */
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
  const imported = await pickAndCopy('video/*', videosDir(), '.mp4');
  if (!imported) return null;
  return { id: newId(), name: imported.displayName || 'Untitled video', fileName: imported.fileName };
}

/** Same as importVideo, for a picture shown for DEFAULT_PICTURE_SECONDS until changed. */
export async function importPicture(): Promise<Video | null> {
  const imported = await pickAndCopy('image/*', videosDir(), '.png');
  if (!imported) return null;
  return {
    id: newId(),
    name: imported.displayName || 'Untitled picture',
    fileName: imported.fileName,
    kind: 'picture',
    seconds: DEFAULT_PICTURE_SECONDS,
  };
}

export function deleteVideoFile(video: Video): void {
  const file = videoFile(video);
  if (file.exists) file.delete();
}
