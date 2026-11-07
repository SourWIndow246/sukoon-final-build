/** @jest-environment node */
// expo-speech-recognition writes every partial and final transcript to Android's log, where any app
// with log access, and every bug report, can read what the person said about their health.
// scripts/quiet-speech-logs.js silences that one function after install; this checks it held.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { quieten, SERVICE_FILE } from '../../scripts/quiet-speech-logs';

const LOUD = `    private fun log(message: String) {
        Log.d("ExpoSpeechService", message)
    }`;

describe('quiet speech logs', () => {
  it('turns the library log function into one that writes nothing', () => {
    const quiet = quieten(`class A {\n${LOUD}\n}`);
    expect(quiet).not.toContain('Log.d("ExpoSpeechService", message)');
    expect(quiet).toContain('private fun log(');
  });

  it('leaves an already quiet file as it is', () => {
    const once = quieten(`class A {\n${LOUD}\n}`);
    expect(quieten(once)).toBe(once);
  });

  it('throws when the library has changed shape, so an upgrade cannot quietly undo it', () => {
    expect(() => quieten('class A { fun other() {} }')).toThrow(/expo-speech-recognition/);
  });

  it('holds in the installed library', () => {
    const installed = readFileSync(join(__dirname, '..', '..', SERVICE_FILE), 'utf8');
    expect(installed).not.toContain('Log.d("ExpoSpeechService", message)');
  });
});
