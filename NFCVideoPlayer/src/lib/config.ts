import AsyncStorage from '@react-native-async-storage/async-storage';

/** A video file the staff imported into the app's private storage. */
export type Video = {
  id: string;
  name: string;
  /** File name inside the app's videos folder (see videos.ts). */
  fileName: string;
};

/** Links one card (by the ID the reader types) to one video. */
export type CardLink = {
  uid: string;
  label: string;
  videoId: string | null;
};

export type TapWhilePlaying = 'switch' | 'ignore';

/** What the tap screen shows while waiting for a card. */
export type IdleDisplay = 'text' | 'image';

/** contain: show the whole image (may letterbox). cover: fill the screen (may crop). */
export type ImageFit = 'contain' | 'cover';

export type AppConfig = {
  pin: string;
  idleDisplay: IdleDisplay;
  /** File name inside the app's images folder (see images.ts), or null if none chosen. */
  idleImageFileName: string | null;
  idleImageFit: ImageFit;
  idleTitle: string;
  idleSubtitle: string;
  unknownCardMessage: string;
  tapWhilePlaying: TapWhilePlaying;
  videos: Video[];
  cards: CardLink[];
};

export const DEFAULT_PIN = '1234';

export const defaultConfig: AppConfig = {
  pin: DEFAULT_PIN,
  idleDisplay: 'text',
  idleImageFileName: null,
  idleImageFit: 'contain',
  idleTitle: 'Tap your card',
  idleSubtitle: 'Hold your card against the reader',
  unknownCardMessage: 'This card is not recognized',
  tapWhilePlaying: 'switch',
  videos: [],
  cards: [],
};

const STORAGE_KEY = 'nfcvideos.config.v1';

/**
 * Loads saved config, merged over the defaults so fields added in later
 * versions get their default value instead of undefined.
 */
export async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultConfig;
    const saved = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...defaultConfig,
      ...saved,
      videos: Array.isArray(saved.videos) ? saved.videos : [],
      cards: Array.isArray(saved.cards) ? saved.cards : [],
    };
  } catch (e) {
    console.warn('Could not load config, using defaults', e);
    return defaultConfig;
  }
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

/**
 * Readers type the card ID in different styles depending on their settings
 * (hex or decimal, with or without spaces or colons). Normalize so the same
 * card always produces the same key.
 */
export function normalizeUid(raw: string): string {
  return raw.replace(/[\s:-]/g, '').toUpperCase();
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
