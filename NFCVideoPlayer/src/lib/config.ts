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

/** A card that opens the staff screen instead of playing a video. */
export type AdminCard = {
  uid: string;
  label: string;
};

/**
 * How staff open the setup screen from the tap screen.
 * corner: hold the top-left corner, then enter the PIN.
 * cards: tap one of the admin cards (the corner does nothing).
 * null: not chosen yet; the app opens setup on launch until it is.
 */
export type AdminAccess = 'corner' | 'cards';

export type Corner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export const CORNERS: { key: Corner; label: string }[] = [
  { key: 'topLeft', label: 'Top left' },
  { key: 'topRight', label: 'Top right' },
  { key: 'bottomLeft', label: 'Bottom left' },
  { key: 'bottomRight', label: 'Bottom right' },
];

/**
 * An optional hidden corner: hold it, enter its code, and its video plays.
 * Top left is only usable for this when admin access is by card (otherwise it
 * is the staff unlock).
 */
export type CornerLink = {
  code: string;
  videoId: string | null;
};

export type CornerLinks = Partial<Record<Corner, CornerLink>>;

/** Corner codes and the staff PIN: 4 to 8 digits. */
export const CODE_PATTERN = /^\d{4,8}$/;

export type TapWhilePlaying = 'switch' | 'ignore';

/** What the tap screen shows while waiting for a card. */
export type IdleDisplay = 'text' | 'image';

/** contain: show the whole image (may letterbox). cover: fill the screen (may crop). */
export type ImageFit = 'contain' | 'cover';

export type AppConfig = {
  adminAccess: AdminAccess | null;
  adminCards: AdminCard[];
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
  corners: CornerLinks;
};

export const DEFAULT_PIN = '1234';

export const defaultConfig: AppConfig = {
  adminAccess: null,
  adminCards: [],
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
  corners: {},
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
    const adminCards = Array.isArray(saved.adminCards) ? saved.adminCards : [];
    let adminAccess: AdminAccess | null =
      saved.adminAccess === 'corner' || saved.adminAccess === 'cards' ? saved.adminAccess : null;
    // Card access with no admin cards would lock staff out: ask again on launch.
    if (adminAccess === 'cards' && adminCards.length === 0) adminAccess = null;
    return {
      ...defaultConfig,
      ...saved,
      videos: Array.isArray(saved.videos) ? saved.videos : [],
      cards: Array.isArray(saved.cards) ? saved.cards : [],
      adminCards,
      adminAccess,
      corners: saved.corners && typeof saved.corners === 'object' && !Array.isArray(saved.corners) ? saved.corners : {},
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
