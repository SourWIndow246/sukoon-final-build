/** @jest-environment node */
// What app.json promises the Android build. Read as plain JSON, the way Expo's prebuild reads it.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { tokens } from '../../src/theme/tokens';

const root = join(__dirname, '../..');
type Plugin = string | [string, Record<string, unknown>];
const config = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')) as {
  expo: { icon: string; android: Record<string, unknown>; plugins: Plugin[] };
};
const { expo } = config;

/** SHA-256 of a file in the project. */
const hashOf = (path: string) => createHash('sha256').update(readFileSync(join(root, path))).digest('hex');

/** The reference app's icon (C:\D\sukoon\assets\icon.png and adaptive-icon.png, the same picture). */
const SUKOON_ICON = '1fb3913321ffef4fff22b7b287c8263121ef38e6012f4d3ea67f4e9ad0666cdc';
/** Expo's blue placeholder pictures, which must not ship. */
const EXPO_PLACEHOLDERS = [
  '119462bb78eb240a65c869fc067ee599639b3cb5a41953f25c07b17d2a8c7e0f', // icon.png
  '9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391', // android-icon-foreground.png
  'fb139c2dee362ebf2070e23b96da6fc0d43f8492de38b8af1fd7223e19b5861d', // android-icon-background.png
  '6371fc2c12e33ad2215a86c281db3d682a81bebe7c957a842c13b8bf00cceb83', // android-icon-monochrome.png
  '5f4c0a732b6325bf4071d9124d2ae67e037cb24fcc9c482ef82bea742109a3b8', // splash-icon.png
];

const splash = expo.plugins.find((plugin): plugin is [string, Record<string, unknown>] =>
  Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
)?.[1];
const adaptiveIcon = expo.android.adaptiveIcon as Record<string, string>;

describe('app.json', () => {
  // Final review I5: Android Auto Backup would copy the encrypted database to the cloud without its
  // key (SecureStore's key is never backed up), and a reinstall would restore a file nothing can
  // read. Health data stays on the phone.
  it('keeps the app out of Android cloud backups', () => {
    expect(expo.android.allowBackup).toBe(false);
  });

  // Only approximate location and the camera are promised. The location and image-picker libraries
  // declare more in their own manifests, so the build blocks what Sukoon does not use: precise
  // location, and the gallery storage permissions that older Androids get from the picker.
  it('blocks precise location and the gallery storage permissions', () => {
    expect(expo.android.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ]),
    );
  });
});

// Final review M2: the judges' first sight of the app was Expo's blue placeholder.
describe('the icon and splash', () => {
  it('uses the Sukoon heart for the app icon', () => {
    expect(expo.icon).toBe('./assets/icon.png');
    expect(hashOf(expo.icon)).toBe(SUKOON_ICON);
  });

  it('uses the Sukoon heart for the Android adaptive icon, with no Expo layers left over', () => {
    expect(adaptiveIcon.foregroundImage).toBe('./assets/adaptive-icon.png');
    expect(hashOf(adaptiveIcon.foregroundImage)).toBe(SUKOON_ICON);
    expect(adaptiveIcon.backgroundImage).toBeUndefined();
    expect(adaptiveIcon.monochromeImage).toBeUndefined();
  });

  it('shows the heart on the dark background colour while the app starts', () => {
    expect(splash).toBeDefined();
    expect(splash?.image).toBe('./assets/icon.png');
    expect(splash?.backgroundColor).toBe(tokens.color.dark.bg);
  });

  it('points only at pictures that exist and are not Expo placeholders', () => {
    for (const path of [expo.icon, adaptiveIcon.foregroundImage, splash?.image as string]) {
      expect({ path, exists: existsSync(join(root, path)) }).toEqual({ path, exists: true });
      expect(EXPO_PLACEHOLDERS).not.toContain(hashOf(path));
    }
  });

  // Sukoon photographs prescriptions and never reads the whole gallery. The microphone is for voice
  // typing: the picker must not block it (false would remove RECORD_AUDIO for the whole app).
  it('asks the image picker for the camera, no gallery permission, and leaves the microphone to voice typing', () => {
    const picker = expo.plugins.find((plugin): plugin is [string, Record<string, unknown>] =>
      Array.isArray(plugin) && plugin[0] === 'expo-image-picker',
    )?.[1];
    expect(picker).toEqual({
      cameraPermission: 'Sukoon uses the camera to photograph prescriptions.',
      photosPermission: false,
      microphonePermission: 'Sukoon uses the microphone for voice typing.',
    });
  });

  it("lets voice typing use the microphone through Google's speech service, without asking for iOS speech access", () => {
    const speech = expo.plugins.find((plugin): plugin is [string, Record<string, unknown>] =>
      Array.isArray(plugin) && plugin[0] === 'expo-speech-recognition',
    );
    expect(speech?.[1]).toMatchObject({
      microphonePermission: 'Sukoon uses the microphone for voice typing.',
      speechRecognitionPermission: false,
    });
    expect(expo.android.blockedPermissions).not.toContain('android.permission.RECORD_AUDIO');
  });
});
