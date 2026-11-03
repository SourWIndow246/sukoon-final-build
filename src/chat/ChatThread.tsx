import { useEffect, useRef } from 'react';
import { Keyboard, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AI_RESULT_TAG } from '../ai/aiCopy';
import { DISCLAIMER } from '../auth/consent';
import { lightHeadline } from '../domain/lightWords';
import { tokens } from '../theme/tokens';
import { Bubble } from '../ui/Bubble';
import { ProgressLine } from '../ui/ProgressLine';
import { Text } from '../ui/Text';
import { TrafficLight } from '../ui/TrafficLight';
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
};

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
export function ChatThread({ chat, onOpenResult, onStartNew }: ChatThreadProps) {
  const reduced = useReducedMotion();
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Messages that were already there when the chat opened (a resumed check-in) are not animated in.
  const restoredUpTo = useRef(chat.messages.length > 1 ? chat.messages[chat.messages.length - 1].key : -1);

  const { lang, result, options, messages, error, busy, answered, expected } = chat;
  const light = result?.light;

  // The newest bubble, and whatever sits under it, always comes into view: when something is added,
  // and when the keyboard opens and leaves the thread less room.
  const showNewest = () => scrollRef.current?.scrollToEnd({ animated: !reduced });

  // A question with buttons, or the result, closes the keyboard, which would otherwise cover them
  // after a typed answer (device check D1). A question answered in words leaves it open.
  const buttonsFor = options.length > 0 ? lastAssistantKey(messages) : -1;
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
        {messages.map((message) => (
          <Bubble
            key={message.key}
            role={message.role}
            text={message.text}
            instant={message.key <= restoredUpTo.current}
          />
        ))}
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

      {result === undefined ? <Composer lang={lang} busy={busy || error === 'reply' || error === 'limit'} onSend={chat.send} /> : null}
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
});
