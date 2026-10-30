/** @jest-environment node */
// What app.json promises the Android build. Read as plain JSON, the way Expo's prebuild reads it.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const config = JSON.parse(readFileSync(join(__dirname, '../../app.json'), 'utf8')) as {
  expo: { android: Record<string, unknown> };
};

describe('app.json', () => {
  // Final review I5: Android Auto Backup would copy the encrypted database to the cloud without its
  // key (SecureStore's key is never backed up), and a reinstall would restore a file nothing can
  // read. Health data stays on the phone.
  it('keeps the app out of Android cloud backups', () => {
    expect(config.expo.android.allowBackup).toBe(false);
  });
});
