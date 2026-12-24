// The words of read-aloud and voice typing. Each takes the app's language, or the chat's inside a chat.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';
import type { VoiceLocale } from './speech';

export function voiceTitle(lang: Lang): string {
  return say(lang, 'Voice', 'आवाज़', 'Awaaz');
}

/** The speaker switch at the top of the chat. */
export function readMessages(lang: Lang): string {
  return say(lang, 'Read messages aloud', 'संदेश बोलकर सुनाएँ', 'Message bolkar sunayein');
}

export function voiceTypingNote(lang: Lang): string {
  return say(
    lang,
    "Voice typing uses Google's speech service, so what you say is sent to Google to be turned into text.",
    'बोलकर लिखने के लिए Google की सेवा इस्तेमाल होती है। आप जो बोलते हैं, वह लिखावट में बदलने के लिए Google को भेजा जाता है।',
    'Bolkar likhne ke liye Google ki service istemal hoti hai. Aap jo bolte hain, woh text mein badalne ke liye Google ko bheja jaata hai.',
  );
}

/** `locale` is the voice the phone does not have; `lang` is the language to say so in. */
export function noVoiceLine(locale: VoiceLocale, lang: Lang = 'English'): string {
  const hindiVoice = locale === 'hi-IN';
  return say(
    lang,
    `This phone has no ${hindiVoice ? 'Hindi' : 'English'} voice. You can add one in Android's text-to-speech settings.`,
    `इस फ़ोन में ${hindiVoice ? 'हिन्दी' : 'अंग्रेज़ी'} आवाज़ नहीं है। इसे फ़ोन की text-to-speech सेटिंग में जोड़ सकते हैं।`,
    `Is phone mein ${hindiVoice ? 'Hindi' : 'English'} awaaz nahi hai. Ise phone ki text-to-speech setting mein jod sakte hain.`,
  );
}

export function startVoice(lang: Lang): string {
  return say(lang, 'Speak your answer', 'बोलकर जवाब दें', 'Bolkar jawab dein');
}

export function stopVoice(lang: Lang): string {
  return say(lang, 'Stop listening', 'सुनना बंद करें', 'Sunna band karein');
}

/** Says the phone's settings, because Sukoon has a Settings of its own with no microphone switch in it. */
export function micDenied(lang: Lang): string {
  return say(
    lang,
    "The microphone is off for Sukoon. Turn it on in your phone's settings, or type your answer.",
    'सुकून के लिए माइक बंद है। फ़ोन की सेटिंग में चालू करें, या लिखकर बताएँ।',
    'Sukoon ke liye mic band hai. Phone ki setting mein chalu karein, ya likhkar batayein.',
  );
}

export function voiceFailed(lang: Lang): string {
  return say(
    lang,
    "Voice typing didn't start. Please try again, or type your answer.",
    'माइक शुरू नहीं हुआ। फिर से कोशिश करें, या लिखकर बताएँ।',
    'Mic shuru nahi hua. Phir se koshish karein, ya likhkar batayein.',
  );
}

/** A button beside "the microphone (or camera, or location) is off", for `Linking.openSettings()`. */
export function openPhoneSettings(lang: Lang): string {
  return say(lang, 'Open phone settings', 'फ़ोन की सेटिंग खोलें', 'Phone ki setting kholein');
}

// The same words in English, for the screens that do not pass a language yet. They go once none does.
export const VOICE = voiceTitle('English');
export const READ_MESSAGES = readMessages('English');
export const VOICE_TYPING_NOTE = voiceTypingNote('English');
export const START_VOICE = startVoice('English');
export const STOP_VOICE = stopVoice('English');
export const MIC_DENIED = micDenied('English');
export const VOICE_FAILED = voiceFailed('English');
