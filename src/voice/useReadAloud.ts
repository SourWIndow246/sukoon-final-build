// Which of Sukoon's messages is being read aloud. With the speaker at the top of the chat on, each
// new message from Sukoon is read once by itself, and turning it on reads the latest one. A
// chat that is being carried on is not read again, and when a screen reader is on nothing is read
// by itself, so the two never talk over each other.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { ChatMessage } from '../chat/useCareChat';
import { speak, stopSpeaking, voiceFor, type VoiceLocale } from './speech';

export type ReadAloudInput = {
  messages: ChatMessage[];
  /** The open check-in; a new one starts the "what is new" count again. */
  checkinId: string | null;
  /** Read each new message from Sukoon by itself. */
  auto: boolean;
  /** The phone has no voice for this language. */
  onNoVoice: (locale: VoiceLocale) => void;
};

export type ReadAloud = {
  speakingKey: number | null;
  /** Read this message, or stop it if it is the one being read. */
  toggle: (message: ChatMessage) => void;
  /** Read Sukoon's latest message now (the speaker was just turned on). Not while a screen reader is on. */
  readLatest: () => Promise<void>;
  stop: () => void;
};

export function useReadAloud({ messages, checkinId, auto, onNoVoice }: ReadAloudInput): ReadAloud {
  const [speakingKey, setSpeakingKey] = useState<number | null>(null);
  const current = useRef<number | null>(null);
  const noVoice = useRef(onNoVoice);
  noVoice.current = onNoVoice;
  // The check-in last looked at, and the newest message in it that is already heard or skipped.
  const seen = useRef<{ checkinId: string | null; upTo: number } | null>(null);
  const mounted = useRef(true);

  const mark = useCallback((key: number | null) => {
    current.current = key;
    setSpeakingKey(key);
  }, []);

  const read = useCallback(
    async (message: ChatMessage) => {
      mark(message.key);
      const outcome = await speak(
        message.text,
        () => {
          if (current.current === message.key) mark(null);
        },
        // Not after the chat has closed, or after another message's button was pressed.
        () => mounted.current && current.current === message.key,
      );
      if (outcome === 'ok') return;
      if (current.current === message.key) mark(null);
      if (outcome === 'no-voice') noVoice.current(voiceFor(message.text));
    },
    [mark],
  );

  const stop = useCallback(() => {
    stopSpeaking();
    mark(null);
  }, [mark]);

  const toggle = useCallback(
    (message: ChatMessage) => {
      if (current.current === message.key) stop();
      else void read(message);
    },
    [read, stop],
  );

  const latest = useRef(messages);
  latest.current = messages;
  const readLatest = useCallback(async () => {
    const message = [...latest.current].reverse().find((m) => m.role === 'assistant');
    if (message === undefined) return;
    const screenReader = await AccessibilityInfo.isScreenReaderEnabled().catch(() => false);
    if (mounted.current && !screenReader) await read(message);
  }, [read]);

  useEffect(() => {
    if (messages.length === 0) return;
    const last = messages[messages.length - 1].key;
    let fresh: ChatMessage | undefined;

    if (seen.current === null || seen.current.checkinId !== checkinId) {
      // First sight of this check-in: only one with nothing said in it yet is new.
      if (!messages.some((m) => m.role === 'user')) fresh = [...messages].reverse().find((m) => m.role === 'assistant');
    } else {
      const upTo = seen.current.upTo;
      fresh = [...messages].reverse().find((m) => m.role === 'assistant' && m.key > upTo);
    }
    seen.current = { checkinId, upTo: last };

    if (!auto || fresh === undefined) return;
    const message = fresh;
    // Not cancelled by the next render: a message once seen as new is read even if the screen draws
    // again before the screen-reader check answers. Only closing the chat stops it.
    void AccessibilityInfo.isScreenReaderEnabled()
      .catch(() => false)
      .then((screenReader) => {
        if (mounted.current && !screenReader) void read(message);
      });
  }, [messages, checkinId, auto, read]);

  // Nothing goes on being read once the chat has closed.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopSpeaking();
    };
  }, []);

  return { speakingKey, toggle, readLatest, stop };
}
