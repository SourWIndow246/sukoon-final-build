// Voice typing through the phone's own speech recogniser (Google's on most Android phones, so the
// audio goes to Google). What is heard is handed back as text; this never sends anything itself.

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExpoSpeechRecognitionModule as recogniser } from 'expo-speech-recognition';

import type { Lang } from '../domain/types';

export type DictationStart = 'ok' | 'denied' | 'failed';

type Subscription = { remove: () => void };

/** Hindi is heard as Devanagari; English and Hinglish as Latin letters, the way a Hinglish chat is written. */
export function dictationLocale(lang: Lang): 'hi-IN' | 'en-IN' {
  return lang === 'Hindi' ? 'hi-IN' : 'en-IN';
}

function canRecognise(): boolean {
  try {
    return recogniser.isRecognitionAvailable();
  } catch {
    return false;
  }
}

export function useDictation() {
  const [available] = useState(canRecognise);
  const [listening, setListening] = useState(false);
  const subscriptions = useRef<Subscription[]>([]);
  // Asking for the microphone takes a moment; a second tap in that time must not start twice.
  const starting = useRef(false);
  const mounted = useRef(true);

  const release = useCallback(() => {
    for (const subscription of subscriptions.current) subscription.remove();
    subscriptions.current = [];
    setListening(false);
  }, []);

  /**
   * Listen once, in the chat's language; `onText` gets the whole of what was heard so far each time.
   * `onFailed` hears of a failure while listening (no internet for Hindi, say), but not of simply
   * hearing nothing.
   */
  const start = useCallback(
    async (lang: Lang, onText: (text: string) => void, onFailed?: () => void): Promise<DictationStart | 'busy'> => {
      if (starting.current) return 'busy';
      starting.current = true;
      release();
      try {
        const permission = await recogniser.requestPermissionsAsync();
        // The composer can go while the microphone is being asked for (Back, or a red): never open it then.
        if (!mounted.current) return 'busy';
        if (!permission.granted) return 'denied';
        subscriptions.current = [
          recogniser.addListener('result', (event) => {
            const transcript = event.results[0]?.transcript;
            if (typeof transcript === 'string') onText(transcript);
          }),
          recogniser.addListener('end', release),
          recogniser.addListener('error', (event) => {
            if (event.error !== 'no-speech' && event.error !== 'aborted' && event.error !== 'speech-timeout') onFailed?.();
          }),
        ];
        recogniser.start({
          lang: dictationLocale(lang),
          interimResults: true,
          continuous: false,
          addsPunctuation: true,
        });
        setListening(true);
        return 'ok';
      } catch {
        release();
        return 'failed';
      } finally {
        starting.current = false;
      }
    },
    [release],
  );

  /** Finish listening; the last words still arrive before it ends. */
  const stop = useCallback(() => {
    try {
      recogniser.stop();
    } catch {
      release();
    }
  }, [release]);

  /** Stop at once and take nothing more from it. */
  const abort = useCallback(() => {
    release();
    try {
      recogniser.abort();
    } catch {
      // Nothing was listening.
    }
  }, [release]);

  // Nothing goes on listening once the chat has closed.
  const active = useRef(false);
  active.current = listening;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (active.current || subscriptions.current.length > 0) abort();
    };
  }, [abort]);

  return { available, listening, start, stop, abort };
}
