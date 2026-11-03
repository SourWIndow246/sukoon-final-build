// Runs after `npm install` (the postinstall script). expo-speech-recognition logs every transcript
// it hears with Log.d, so what a person says about their health would sit in Android's log. This
// replaces the body of the library's one private `log` function with nothing. It is safe to run
// again, and it fails loudly if a new version of the library no longer has that function, so an
// upgrade cannot undo it without anyone noticing.

const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const SERVICE_FILE =
  'node_modules/expo-speech-recognition/android/src/main/java/expo/modules/speechrecognition/ExpoSpeechService.kt';

const LOUD = /private fun log\(message: String\) \{\s*Log\.d\("ExpoSpeechService", message\)\s*\}/;
const QUIET = 'private fun log(@Suppress("UNUSED_PARAMETER") message: String) {\n        // Sukoon: never log what was heard (scripts/quiet-speech-logs.js).\n    }';

/** The Kotlin source with the log function silenced. */
function quieten(source) {
  if (source.includes('Sukoon: never log what was heard')) return source;
  if (!LOUD.test(source)) throw new Error('expo-speech-recognition changed: its log function was not found to quieten.');
  return source.replace(LOUD, QUIET);
}

if (require.main === module) {
  const path = join(__dirname, '..', SERVICE_FILE);
  writeFileSync(path, quieten(readFileSync(path, 'utf8')));
  console.log('quiet-speech-logs: transcript logging is off');
}

module.exports = { quieten, SERVICE_FILE };
