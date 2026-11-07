// The words of read-aloud and voice typing.

import type { VoiceLocale } from './speech';

export const VOICE = 'Voice';
export const READ_ALOUD = 'Read aloud';
export const STOP_READING = 'Stop reading';
export const READ_QUESTIONS = 'Read questions aloud';
export const READ_QUESTIONS_HINT = "Sukoon reads each new question out loud. Turn your phone's volume up.";
export const VOICE_TYPING_NOTE =
  "Voice typing uses Google's speech service, so what you say is sent to Google to be turned into text.";

export function noVoiceLine(locale: VoiceLocale): string {
  const language = locale === 'hi-IN' ? 'Hindi' : 'English';
  return `This phone has no ${language} voice. You can add one in Android's text-to-speech settings.`;
}

export const START_VOICE = 'Speak your answer';
export const STOP_VOICE = 'Stop listening';
export const MIC_DENIED = 'Sukoon needs the microphone for voice typing. You can allow it in Settings.';
export const VOICE_FAILED = "Voice typing didn't start. Please try again, or type your answer.";
