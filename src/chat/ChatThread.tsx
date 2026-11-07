import { useEffect, useRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { Square, Volume2 } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AI_RESULT_TAG } from '../ai/aiCopy';
import { DISCLAIMER } from '../auth/consent';
import { lightHeadline } from '../domain/lightWords';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Bubble } from '../ui/Bubble';
import { ProgressLine } from '../ui/ProgressLine';
import { Text } from '../ui/Text';
import { TrafficLight } from '../ui/TrafficLight';
import type { ReadAloud } from '../voice/useReadAloud';
import { READ_ALOUD, STOP_READING } from '../voice/voiceCopy';
import { AnswerButtons } from './AnswerButtons';
import { ChatNotice } from './ChatNotice';
import { Composer } from './Composer';
import { FinishedCard } from './FinishedCard';
import { PRACTICE_RESULT, listeningLabel, listeningSub, progressLabel } from './chatCopy';
import type { CareChat, ChatMessage } from './useCareChat';

type ChatThreadProps = {
  chat: CareChat;
  onOpenResult: (checkinId: string) => void;
  onStartNew: () => void;
  /** The speaker buttons on Sukoon's messages; none when it is not given. */
  readAloud?: ReadAloud;
  /** A short line for the person from the composer (the microphone refused, say). */
  onNotice?: (text: string) => void;
  /** Voice typing began. */
  onVoiceStart?: () => void;
};

const SPEAKER_SIZE = tokens.space[4];

/** The speaker beside one of Sukoon's messages: it reads the message aloud, or stops it. */
function Speaker({ speaking, onPress }: { speaking: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const Icon = speaking ? Square : Volume2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={speaking ? STOP_READING : READ_ALOUD}
      hitSlop={tokens.space[1]}
      onPress={onPress}
      style={styles.speaker}
    >
      <Icon color={c.accent} size={SPEAKER_SIZE} />
    </Pressable>
  );
}

// A little of what came before stays in sight above the question.
const ABOVE_QUESTION = tokens.space[1];

/**
 * Where the thread scrolls when it changes. A question with answer buttons goes to the top, so the
 * buttons beneath it (tall with Easy reading on) cannot push it out of sight; anything else goes to
 * the end, as a chat does. Until that question has been measured the thread stays still: scrolling
 * to the end first starts an animation that, on Android, outlasts the scroll to the question.
 */
export function scrollTarget({ questionY, buttons }: { questionY: number | null; buttons: boolean }): { y: number } | 'end' | 'wait' {
  if (!buttons) return 'end';
  if (questionY === null) return 'wait';
  return { y: Math.max(0, questionY - ABOVE_QUESTION) };
}

/** The key of the latest thing Sukoon said, which is the question the buttons are for. */
function lastAssistantKey(messages: ChatMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index].role === 'assistant') return messages[index].key;
  }
  return -1;
}

/**
 * The chat itself: the light box and progress line pinned at the top, the conversation that scrolls
 * beneath them, and, until the check-in ends, the composer. The disclaimer is always at the bottom.
 */
export function ChatThread({ chat, onOpenResult, onStartNew, readAloud, onNotice, onVoiceStart }: ChatThreadProps) {
  const reduced = useReducedMotion();
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Messages that were already there when the chat opened (a resumed check-in) are not animated in.
  const restoredUpTo = useRef(chat.messages.length > 1 ? chat.messages[chat.messages.length - 1].key : -1);

  const { lang, result, options, messages, error, busy, answered, expected } = chat;
  const light = result?.light;

  // The newest bubble, and whatever sits under it, always comes into view: when something is added,
  // and when the keyboard opens and leaves the thread less room.
  // Where the question the buttons are for sits in the thread, once it has been laid out.
  const questionY = useRef<{ key: number; y: number } | null>(null);

  // A question with buttons, or the result, closes the keyboard, which would otherwise cover them
  // after a typed answer (device check D1). A question answered in words leaves it open.
  const lastKey = lastAssistantKey(messages);
  const buttonsFor = options.length > 0 ? lastKey : -1;
  const showNewest = () => {
    const at = questionY.current !== null && questionY.current.key === buttonsFor ? questionY.current.y : null;
    const target = scrollTarget({ questionY: at, buttons: buttonsFor !== -1 });
    if (target === 'wait') return;
    if (target === 'end') scrollRef.current?.scrollToEnd({ animated: !reduced });
    else scrollRef.current?.scrollTo({ y: target.y, animated: !reduced });
  };
  useEffect(() => {
    if (buttonsFor !== -1 || light !== undefined) Keyboard.dismiss();
  }, [buttonsFor, light]);

  return (
    <>
      <View style={styles.pinned}>
        <TrafficLight
          light={light}
          label={light === undefined ? listeningLabel(lang) : lightHeadline(light, lang)}
          sub={light === undefined ? listeningSub(lang) : result?.practice ? PRACTICE_RESULT : AI_RESULT_TAG}
        />
        <ProgressLine answered={answered} expected={expected} label={progressLabel(lang, answered, expected)} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.thread}
        contentContainerStyle={styles.threadContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={showNewest}
        onLayout={showNewest}
        testID="chat-thread"
      >
        {messages.map((message) => {
          const bubble = (
            <Bubble
              key={message.key}
              role={message.role}
              text={message.text}
              instant={message.key <= restoredUpTo.current}
              style={readAloud !== undefined && message.role === 'assistant' ? styles.besideSpeaker : undefined}
            />
          );
          // Beside the bubble, not inside it: the bubble is read out as one item, and a button
          // inside it could not be reached on its own.
          const shown =
            readAloud === undefined || message.role !== 'assistant' ? (
              bubble
            ) : (
              <View key={message.key} style={styles.withSpeaker}>
                {bubble}
                <Speaker speaking={readAloud.speakingKey === message.key} onPress={() => readAloud.toggle(message)} />
              </View>
            );
          if (message.role !== 'assistant') return shown;
          // Every message from Sukoon sits in the same wrapper, so one does not move in the tree
          // (and rise in again) when a newer one arrives. Only the latest is measured, so the
          // thread can bring it to the top.
          return (
            <View
              key={message.key}
              onLayout={
                message.key === lastKey
                  ? (event) => {
                      questionY.current = { key: message.key, y: event.nativeEvent.layout.y };
                      showNewest();
                    }
                  : undefined
              }
              testID={`question-${message.key}`}
            >
              {shown}
            </View>
          );
        })}
        {options.length > 0 ? (
          // Keyed by the question they answer: they stagger in once for each question, and not
          // again when the person's own bubble is added to the thread beneath it.
          <AnswerButtons
            key={lastAssistantKey(messages)}
            options={options}
            disabled={busy}
            onPick={(option) => void chat.send(option)}
          />
        ) : null}
        {error === null ? null : <ChatNotice
            error={error}
            busy={busy}
            onRetry={() => void chat.retry()}
            onCarryOn={() => void chat.carryOnPractice()}
          />}
        {result === undefined || chat.checkinId === null ? null : (
          <FinishedCard
            result={result}
            lang={lang}
            busy={busy}
            onOpenResult={() => onOpenResult(chat.checkinId as string)}
            onStartNew={onStartNew}
          />
        )}
      </ScrollView>

      {result === undefined ? (
        <Composer
          lang={lang}
          busy={busy || error === 'reply'}
          onSend={chat.send}
          onNotice={onNotice}
          onVoiceStart={onVoiceStart}
        />
      ) : null}
      <Text variant="caption" style={styles.disclaimer}>
        {DISCLAIMER}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  pinned: { gap: tokens.space[1] },
  thread: { flex: 1 },
  threadContent: { gap: tokens.space[2], paddingVertical: tokens.space[3] },
  disclaimer: { textAlign: 'center', paddingVertical: tokens.space[1] },
  // Room for the speaker beside the bubble on a narrow phone.
  besideSpeaker: { maxWidth: '80%', flexShrink: 1 },
  withSpeaker: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[1] },
  speaker: { width: tokens.touch, height: tokens.touch, alignItems: 'center', justifyContent: 'center' },
});
