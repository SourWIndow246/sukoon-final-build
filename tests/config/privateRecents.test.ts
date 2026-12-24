/** @jest-environment node */
// Android's recent-apps view shows no picture of Sukoon, and the person can still take their own screenshots.
// This checks that the small Android module is found by the build and says what it should; that the picture
// is really gone can only be seen on a phone.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const PACKAGE = 'expo.modules.sukoonprivaterecents.SukoonPrivateRecentsPackage';

/** Every Kotlin file of Sukoon's own modules, without comments. */
const ownKotlin = readdirSync(join(root, 'modules'), { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.kt'))
  .map((path) => readFileSync(join(root, 'modules', path), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''))
  .join('\n');

describe('the recent-apps picture', () => {
  it('is switched off by a module that the Android build links by itself', () => {
    const cli = join(root, 'node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js');
    const found = JSON.parse(
      execFileSync(process.execPath, [cli, 'resolve', '-p', 'android', '--json'], { cwd: root, encoding: 'utf8' }),
    ) as { modules: { packageName: string; projects?: { packages?: string[] }[]; packages?: string[] }[] };

    expect(JSON.stringify(found.modules.find((module) => module.packageName === 'sukoon-private-recents'))).toContain(PACKAGE);
  }, 60_000);

  it('is switched off only where Android can do that alone, from version 13', () => {
    expect(ownKotlin).toMatch(/SDK_INT >= Build\.VERSION_CODES\.TIRAMISU\) \{\s*activity\.setRecentsScreenshotEnabled\(false\)/);
  });

  it('never blocks screenshots, which people take for their doctor', () => {
    expect(ownKotlin).not.toMatch(/FLAG_SECURE|setSecure/);
  });
});
