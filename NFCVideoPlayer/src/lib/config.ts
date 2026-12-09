import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * A video or picture the staff imported into the app's private storage.
 * (Called Video for history: saved data from before pictures has no `kind`.)
 */
export type Video = {
  id: string;
  name: string;
  /** File name inside the app's videos folder (see videos.ts). Pictures live there too. */
  fileName: string;
  /** Missing means 'video'. */
  kind?: 'video' | 'picture';
  /** Pictures only: seconds on screen before returning to the tap screen. */
  seconds?: number;
};

export const DEFAULT_PICTURE_SECONDS = 10;

export function isPicture(item: Video): boolean {
  return item.kind === 'picture';
}

export function pictureSeconds(item: Video): number {
  const s = item.seconds;
  return typeof s === 'number' && s >= 1 ? s : DEFAULT_PICTURE_SECONDS;
}

/** Links one card (by the ID the reader types) to one video or picture (`videoId`). */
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
 * pin: long-press the middle of the tap screen, then enter the staff PIN.
 * cards: tap one of the admin cards (the middle long-press does nothing).
 * null: not chosen yet; the app opens setup on launch until it is.
 */
export type AdminAccess = 'pin' | 'cards';

export type Corner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export const CORNERS: { key: Corner; label: string }[] = [
  { key: 'topLeft', label: 'Top left' },
  { key: 'topRight', label: 'Top right' },
  { key: 'bottomLeft', label: 'Bottom left' },
  { key: 'bottomRight', label: 'Bottom right' },
];

/**
 * An optional hidden corner: tap it and its video or picture shows. With
 * codeRequired on, the player must enter its code first.
 */
export type CornerLink = {
  code: string;
  videoId: string | null;
  /** Off (or missing) means a tap shows the content straight away. */
  codeRequired?: boolean;
};

export type CornerLinks = Partial<Record<Corner, CornerLink>>;

/** Corner codes and the staff PIN: 4 to 8 digits. */
export const CODE_PATTERN = /^\d{4,8}$/;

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
      saved.adminAccess === 'pin' || saved.adminAccess === 'cards' ? saved.adminAccess : null;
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
