// Reading Sukoon's messages aloud with the phone's own text-to-speech. Nothing leaves the phone.
// The voice follows the script of the text: Devanagari is read by a Hindi voice, and Latin letters
// (English, and Hinglish, which an Indian English voice reads far better than a Hindi one) by en-IN.

import * as Speech from 'expo-speech';

export type VoiceLocale = 'hi-IN' | 'en-IN';
export type SpeakOutcome = 'ok' | 'no-voice' | 'stopped' | 'failed';

const DEVANAGARI = /[ऀ-ॿ]/;
// A little slower than normal: the people listening are often older.
const RATE = 0.95;

export function voiceFor(text: string): VoiceLocale {
  return DEVANAGARI.test(text) ? 'hi-IN' : 'en-IN';
}

const normalised = (language: string) => language.replace(/_/g, '-').toLowerCase();

/**
 * The phone's voices, or [] when it will not say. Android's expo-speech cannot take "hi-IN" as a
 * language (it wants "hi") and falls back to the phone's own language, so the voice is named
 * instead: one for exactly this locale if there is one, else any voice for the language.
 */
async function voices(): Promise<Speech.Voice[]> {
  try {
    return await Speech.getAvailableVoicesAsync();
  } catch {
    return [];
  }
}

function voiceIn(list: Speech.Voice[], locale: VoiceLocale): Speech.Voice | undefined {
  const wanted = locale.toLowerCase();
  return (
    list.find((voice) => normalised(voice.language) === wanted) ??
    list.find((voice) => normalised(voice.language).startsWith(wanted.slice(0, 2)))
  );
}

/** Stop anything being read now. Never throws. */
export function stopSpeaking(): void {
  try {
    void Speech.stop().catch(() => undefined);
  } catch {
    // Nothing is being read, or there is no speech service: either way there is nothing to stop.
  }
}

/**
 * Read `text` aloud after stopping whatever was being read. `onDone` runs when it ends or is
 * stopped. `stillWanted` is asked once the voices are known (the first time can take a moment), so
 * a message is not read out after the chat has closed.
 */
export async function speak(text: string, onDone?: () => void, stillWanted: () => boolean = () => true): Promise<SpeakOutcome> {
  const locale = voiceFor(text);
  const list = await voices();
  const voice = voiceIn(list, locale);
  if (list.length > 0 && voice === undefined) return 'no-voice';
  if (!stillWanted()) return 'stopped';
  stopSpeaking();
  try {
    Speech.speak(text, {
      language: locale.slice(0, 2),
      ...(voice ? { voice: voice.identifier } : {}),
      rate: RATE,
      onDone,
      onStopped: onDone,
      onError: onDone,
    });
    return 'ok';
  } catch {
    return 'failed';
  }
}
