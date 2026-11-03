// Reading Sukoon's messages aloud with the phone's own text-to-speech. Nothing leaves the phone.
// The voice follows the script of the text: Devanagari is read by a Hindi voice, and Latin letters
// (English, and Hinglish, which an Indian English voice reads far better than a Hindi one) by en-IN.

import * as Speech from 'expo-speech';

export type VoiceLocale = 'hi-IN' | 'en-IN';
export type SpeakOutcome = 'ok' | 'no-voice' | 'failed';

const DEVANAGARI = /[ऀ-ॿ]/;
// A little slower than normal: the people listening are often older.
const RATE = 0.95;

export function voiceFor(text: string): VoiceLocale {
  return DEVANAGARI.test(text) ? 'hi-IN' : 'en-IN';
}

const normalised = (language: string) => language.replace(/_/g, '-').toLowerCase();

/** False only when the phone lists its voices and none speaks this language. */
async function hasVoice(locale: VoiceLocale): Promise<boolean> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (voices.length === 0) return true; // the phone does not say: try anyway
    const wanted = locale.slice(0, 2);
    return voices.some((voice) => normalised(voice.language).startsWith(wanted));
  } catch {
    return true;
  }
}

/** Stop anything being read now. Never throws. */
export function stopSpeaking(): void {
  try {
    void Speech.stop().catch(() => undefined);
  } catch {
    // Nothing is being read, or there is no speech service: either way there is nothing to stop.
  }
}

/** Read `text` aloud after stopping whatever was being read. `onDone` runs when it ends or is stopped. */
export async function speak(text: string, onDone?: () => void): Promise<SpeakOutcome> {
  const language = voiceFor(text);
  if (!(await hasVoice(language))) return 'no-voice';
  stopSpeaking();
  try {
    Speech.speak(text, { language, rate: RATE, onDone, onStopped: onDone, onError: onDone });
    return 'ok';
  } catch {
    return 'failed';
  }
}
