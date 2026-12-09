import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

/**
 * Which build this is: 'test' (interactive testing, e.g. on the Tab A8) or
 * 'kiosk' (start on power-up / lock task). Set by app.config.js from the EAS
 * build profile.
 */
export const buildFlavor: 'test' | 'kiosk' =
  Constants.expoConfig?.extra?.buildFlavor === 'kiosk' ? 'kiosk' : 'test';

export type KioskStatus = { deviceOwner: boolean; locked: boolean };

type KioskNative = {
  getStatus(): Promise<KioskStatus>;
  unlock(): Promise<boolean>;
  lock(): Promise<boolean>;
  releaseDeviceOwner(): Promise<boolean>;
};

/** Native side from plugins/withKioskMode.js. Only present in kiosk builds. */
export const kioskNative: KioskNative | null = NativeModules.KioskModule ?? null;
