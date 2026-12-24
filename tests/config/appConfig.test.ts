/** @jest-environment node */
// What app.json promises the Android build. Read as plain JSON, the way Expo's prebuild reads it.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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

/**
 * The Sukoon roof-and-light icon set (2026-12-17). Source artwork: founder/logo/launch in the old
 * sukoon repo; a changed picture must be a deliberate change here too.
 */
const ICONS = {
  /** Cream roof and amber light on a full green square. */
  icon: 'fc095c8c8f8af5b009ed157881e1b75aed3a440971326f46b65173ea3b866da9',
  /** The same mark on a transparent layer, inside Android's adaptive-icon safe zone. */
  adaptive: 'a5a20cfdfa5a78761c6af1bcf358294e6846e4a0c9fe0d7c5442c48ab3c35a51',
  /** One-colour version for Android 13 themed icons. */
  monochrome: '77e277a3120d9ccedaa156b68c6bd37daf75126eeaa8e8aef747e9d68e5d20e0',
  /** The mark alone, cream and amber, for the dark start-up screen. */
  splash: '86b92b2e46ae91c3ddbbedf423e6c6521eb5118cfc559a2feef88a51ae383235',
};
/** The icon background: the brand green, the light theme's primary. */
const ICON_BACKGROUND = '#0F5C40';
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

// Touch feedback goes through Android's own View.performHapticFeedback, which needs no permission. The
// other expo-haptics calls drive the vibrator, which would now fail, so nothing may use them.
describe('vibration', () => {
  it('is not asked for', () => {
    expect(expo.android.blockedPermissions).toContain('android.permission.VIBRATE');
  });

  it('is not needed: only the call that works without it is used', () => {
    const files = (folder: string): string[] =>
      readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
        const path = `${folder}/${entry.name}`;
        if (entry.isDirectory()) return files(path);
        return /\.tsx?$/.test(entry.name) ? [path] : [];
      });
    const using = [...files('src'), ...files('app')].filter((path) =>
      /expo-haptics'|\bVibration\b/.test(readFileSync(join(root, path), 'utf8')),
    );
    expect(using).toEqual(['src/ui/haptics.ts']);
    const haptics = readFileSync(join(root, 'src/ui/haptics.ts'), 'utf8');
    expect(haptics).toContain('performAndroidHapticsAsync');
    expect(haptics).not.toMatch(/\b(impactAsync|notificationAsync|selectionAsync)\b/);
  });
});

// Final review M2: the judges' first sight of the app was Expo's blue placeholder.
describe('the icon and splash', () => {
  it('uses the Sukoon roof-and-light icon for the app icon', () => {
    expect(expo.icon).toBe('./assets/icon.png');
    expect(hashOf(expo.icon)).toBe(ICONS.icon);
  });

  it('builds the Android adaptive icon from the roof mark on the brand green, with a themed-icon layer', () => {
    expect(adaptiveIcon.foregroundImage).toBe('./assets/adaptive-icon.png');
    expect(hashOf(adaptiveIcon.foregroundImage)).toBe(ICONS.adaptive);
    expect(adaptiveIcon.monochromeImage).toBe('./assets/monochrome-icon.png');
    expect(hashOf(adaptiveIcon.monochromeImage)).toBe(ICONS.monochrome);
    expect(adaptiveIcon.backgroundImage).toBeUndefined();
    expect(adaptiveIcon.backgroundColor).toBe(ICON_BACKGROUND);
    expect(tokens.color.light.primary).toBe(ICON_BACKGROUND);
  });

  it('shows the roof mark on the dark background colour while the app starts', () => {
    expect(splash).toBeDefined();
    expect(splash?.image).toBe('./assets/splash-icon.png');
    expect(hashOf(splash?.image as string)).toBe(ICONS.splash);
    expect(splash?.backgroundColor).toBe(tokens.color.dark.bg);
  });

  it('points only at pictures that exist and are not Expo placeholders', () => {
    for (const path of [
      expo.icon,
      adaptiveIcon.foregroundImage,
      adaptiveIcon.monochromeImage,
      splash?.image as string,
    ]) {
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
