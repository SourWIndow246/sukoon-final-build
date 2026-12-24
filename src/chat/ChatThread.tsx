import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { aiReport } from '../ai/aiCopy';
import { CallButton } from '../result/RedActions';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Bubble } from '../ui/Bubble';
import { Button } from '../ui/Button';
import { tick, warning } from '../ui/haptics';
import { EditIcon, FlagIcon, PlusIcon } from '../ui/icons';
import { useKeyboardOpen } from '../ui/KeyboardAware';
import { Text } from '../ui/Text';
import { TypingDots } from '../ui/TypingDots';
import { useReduceMotion } from '../ui/useReduceMotion';
import { AnswerButtons } from './AnswerButtons';
import { Band } from './Band';
import { ChatNotice } from './ChatNotice';
import { ChatStatus } from './ChatStatus';
import { Composer, type ComposerHandle } from './Composer';
import { FinishedCard } from './FinishedCard';
import { KindNotice, kindNote } from './KindNotice';
import { VoiceNoteCard, type VoiceNote } from './VoiceNoteCard';
import {
  changeLastAnswer,
  chooseAboveFirst,
  listeningSub,
  readOnlyInMemory,
  readOnlyNote,
  startNewCheckin,
  stillReplying,
  writingLabel,
} from './chatCopy';
import { ANSWER_GUARD_MS, type CareChat, type ChatMessage } from './useCareChat';

type ChatThreadProps = {
  chat: CareChat;
  onOpenResult: (checkinId: string) => void;
  onStartNew: () => void;
  /** Report the latest reply of a smart chat. */
  onReport?: () => void;
  /** Voice typing began. Resolves true when it is the first time, and the note about it is due. */
  onVoiceStart?: () => Promise<boolean>;
  /** Whether the microphone is open, each time that changes. */
  onListening?: (listening: boolean) => void;
};

/**
 * How long a tapped answer stays lit among the faded ones at the least: the fade, and a moment to see the
 * tick. Saving is often done sooner than that, and is never held up by it, nor is the reply being worked out.
 */
export const LIT_MS = tokens.motion.fast + tokens.motion.press;

/** One empty list, so "no buttons" is the same value from one render to the next. */
const NO_OPTIONS: string[] = [];

// A little of what came before stays in sight above the question.
const ABOVE = tokens.space[1];
/** From this height the notice's second line has a place at the top, beside the first. */
const ROOMY = 740;
/** With text bigger than this in all, the notice alone would fill a small phone, so it scrolls. */
const PINNED_UP_TO = 1.7;

type Places = {
  /** Where the latest question is, and whether it has buttons under it. */
  questionY: number | null;
  buttons: boolean;
  /** The check-in is over, and where its card is. */
  finished?: boolean;
  resultY?: number | null;
};

/**
 * Where the thread scrolls when it changes. A question with answer buttons goes to the top, so the
 * buttons beneath it (tall with Easy reading on) cannot push it out of sight, and so does the card a
 * check-in ends with; anything else goes to the end, as a chat does. Until that has been measured the
 * thread stays still: scrolling to the end first starts an animation that, on Android, outlasts the
 * scroll to it.
 */
export function scrollTarget({ questionY, buttons, finished = false, resultY = null }: Places): { y: number } | 'end' | 'wait' {
  if (!finished && !buttons) return 'end';
  const at = finished ? resultY : questionY;
  return at === null ? 'wait' : { y: Math.max(0, at - ABOVE) };
}

/** The key of the latest thing Sukoon said, which is the question the buttons are for. */
function lastAssistantKey(messages: ChatMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index].role === 'assistant') return messages[index].key;
  }
  return -1;
}

/**
 * Which messages take the place of the typing dots, so they can grow out of them. Only those that came
 * after the dots had been there long enough to be seen; a quick reply comes in like any other.
 */
function useFromDots(messages: ChatMessage[], waiting: boolean): (key: number) => boolean {
  const since = useRef<number | null>(null);
  const met = useRef(new Set<number>());
  const fromDots = useRef(new Set<number>());

  for (const { key, role } of messages) {
    if (met.current.has(key)) continue;
    met.current.add(key);
    const seen = since.current !== null && Date.now() - since.current >= tokens.motion.base;
    if (role === 'assistant' && seen) fromDots.current.add(key);
  }
  useEffect(() => {
    since.current = waiting ? Date.now() : null;
  }, [waiting]);

  return (key) => fromDots.current.has(key);
}

/**
 * The chat itself: the lanterns and the twig, the conversation that scrolls beneath them, and what stands at
 * the foot of the screen: the composer while the check-in goes on, and Call 112 the moment it is red.
 */
export function ChatThread({ chat, onOpenResult, onStartNew, onReport, onVoiceStart, onListening }: ChatThreadProps) {
  const { easyReading, largeText, fontScale } = useTheme();
  const { height } = useWindowDimensions();
  const reduced = useReduceMotion();
  const keyboardOpen = useKeyboardOpen();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const { status, lang, error, busy, answered, expected, checkinId, kind } = chat;
  const red = chat.result?.light === 'red';
  const readonly = status === 'readonly';
  // Someone who has died: nothing new begins about them.
  const remembered = chat.member?.passedAway === true ? chat.member : null;

  // The answer that was tapped. The chat takes the options away as soon as it has one, so they are kept
  // here for a moment: the chosen one lit, the others faded. What comes after it is drawn once that has
  // been seen, except a red or something that went wrong, which are drawn at once.
  const [picked, setPicked] = useState<{ key: number; options: string[]; option: string; checkinId: string | null } | null>(null);
  const leaving = picked !== null && picked.checkinId === checkinId && error === null && !red ? picked : null;
  const messages = leaving === null ? chat.messages : chat.messages.filter(({ key }) => key <= leaving.key);
  const options = leaving === null ? chat.options : NO_OPTIONS;
  const result = leaving === null ? chat.result : undefined;
  const light = result?.light;
  const lastKey = lastAssistantKey(messages);
  const lastMessage = messages[messages.length - 1];

  // Each check-in as it was when it was put on the screen: what was there already does not come in
  // again, and a light that was already on is not lit again.
  const opened = useRef<{ id: string | null; upTo: number; lit: boolean }>({ id: null, upTo: -1, lit: false });
  if (opened.current.id !== checkinId) {
    const upTo = messages.length > 1 ? messages[messages.length - 1].key : -1;
    opened.current = { id: checkinId, upTo, lit: result !== undefined };
  }
  const freshLight = light !== undefined && !opened.current.lit;
  useEffect(() => {
    if (red && freshLight) warning();
  }, [red, freshLight]);

  // Sukoon has the turn: the chat is opening, or working on a reply to what the person just said. A
  // failed reply shows its notice instead.
  const waiting =
    status === 'loading' ||
    (busy && error === null && result === undefined && (lastMessage === undefined || lastMessage.role === 'user'));
  const fromDots = useFromDots(messages, waiting);

  const answers = leaving?.options ?? options;
  const composer = useRef<ComposerHandle>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(litTimer.current), []);
  // When the buttons that waited for a lit answer were drawn. The chat's own guard against a double tap
  // began when it had them, which was a little before.
  const drawnAt = useRef(0);
  async function pick(option: string) {
    // Nothing is felt or lit for a tap that does not count.
    if (!chat.canPick() || Date.now() - drawnAt.current < ANSWER_GUARD_MS) return;
    tick();
    setVoiceNote(null);
    composer.current?.stopListening(); // the question is answered: nothing more is heard for it
    setPicked({ key: lastKey, options, option, checkinId });
    const seen = new Promise<void>((resolve) => {
      litTimer.current = setTimeout(resolve, LIT_MS);
    });
    if (await chat.pick(option).catch(() => false)) {
      await seen;
      drawnAt.current = Date.now();
    }
    setPicked(null); // it is in the thread now, or it was not taken and can be tapped again
  }

  // About voice typing: said in the thread, where it covers nothing and can be read slowly. It belongs to
  // the question it came under, and goes with it.
  const [noted, setVoiceNote] = useState<{ note: VoiceNote; under: number } | null>(null);
  const voiceNote = noted !== null && noted.under === lastKey && result === undefined ? noted.note : null;
  // It comes in at the end of the thread, and is brought into view that once.
  const noteDue = useRef(false);
  function sayNote(note: VoiceNote) {
    noteDue.current = true;
    setVoiceNote({ note, under: lastKey });
  }

  // Words that were not taken went back to the box. Unless it is said why, Send seems to do nothing.
  const [refused, setRefused] = useState(false);
  const blocked = error === 'reply' || error === 'limit';
  useEffect(() => {
    if (!busy && !blocked) setRefused(false);
  }, [busy, blocked, refused]);
  const held = !refused ? null : blocked ? chooseAboveFirst(lang) : busy ? stillReplying(lang) : null;
  async function send(text: string) {
    setVoiceNote(null);
    const taken = await chat.send(text);
    setRefused(!taken);
    return taken;
  }

  // The newest thing always comes into view: when something is added, and when the keyboard opens and
  // leaves the thread less room.
  const questionY = useRef<{ key: number; y: number } | null>(null);
  const resultY = useRef<{ id: string | null; y: number } | null>(null);
  const placed = useRef<string | null>(null);
  const buttonsFor = options.length > 0 ? lastKey : -1;
  const showNewest = () => {
    const noteIsNew = noteDue.current && voiceNote !== null;
    const target = scrollTarget({
      questionY: questionY.current?.key === buttonsFor ? questionY.current.y : null,
      // A notice under the buttons is what matters then, and it is at the end.
      buttons: buttonsFor !== -1 && error === null && !noteIsNew,
      finished: result !== undefined,
      resultY: resultY.current?.id === checkinId ? resultY.current.y : null,
    });
    if (target === 'wait') return;
    // A chat opens where it left off, and red is simply there: neither is worth watching scroll by.
    const animated = !reduced && !red && placed.current === checkinId;
    placed.current = checkinId;
    if (target === 'end') scrollRef.current?.scrollToEnd({ animated });
    else scrollRef.current?.scrollTo({ y: target.y, animated });
  };

  // A question with buttons, or the result, closes the keyboard, which would otherwise cover them
  // after a typed answer (device check D1). A question answered in words leaves it open.
  useEffect(() => {
    if (buttonsFor !== -1 || light !== undefined) Keyboard.dismiss();
  }, [buttonsFor, light]);

  // What stays at the top. The question always has to have room under it, so with large text the
  // lanterns scroll with the thread, and while someone types they make way for the keyboard.
  const textSize = fontScale * (easyReading ? tokens.type.scale.extraLarge : 1);
  const pinStatus = !largeText && (!keyboardOpen || result !== undefined);
  const pinNotice = !largeText || (!keyboardOpen && textSize <= PINNED_UP_TO);
  const note = kind === null ? null : kindNote(kind, lang);
  const pinNote = !largeText && !keyboardOpen && height >= ROOMY;
  const statusView = (
    <ChatStatus lang={lang} result={result} answered={answered} expected={expected} play={freshLight} readonly={readonly} />
  );
  const noticeView = kind === null ? null : <KindNotice kind={kind} note={pinNote ? note : null} />;
  const starting = status === 'chatting' && answered === 0 && result === undefined;

  return (
    <>
      <View style={styles.pinned} testID="chat-pinned">
        {pinStatus ? statusView : null}
        {pinNotice ? noticeView : null}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.thread}
        contentContainerStyle={styles.threadContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          showNewest();
          // The note is in the thread by now, so that was its turn.
          if (voiceNote !== null) noteDue.current = false;
        }}
        onLayout={showNewest}
        testID="chat-thread"
      >
        {pinNotice ? null : noticeView}
        {largeText ? statusView : null}
        {note === null || pinNote ? null : (
          <Text variant="caption" muted>
            {note}
          </Text>
        )}
        {starting ? (
          <Text variant="caption" muted>
            {listeningSub(lang)}
          </Text>
        ) : null}

        {messages.map((message) => {
          const shown = (
            <Bubble
              key={message.key}
              role={message.role}
              text={message.text}
              instant={message.key <= opened.current.upTo}
              unfold={fromDots(message.key)}
            />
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
        {answers.length > 0 ? (
          // Keyed by the question they answer: they stagger in once for each question, and not
          // again when one is tapped or the person's own bubble is added beneath them.
          <AnswerButtons key={lastKey} options={answers} picked={leaving?.option ?? null} onPick={(option) => void pick(option)} />
        ) : null}
        {chat.canUndo && leaving === null ? (
          <Button label={changeLastAnswer(lang)} icon={EditIcon} variant="ghost" onPress={() => void chat.undoLast()} />
        ) : null}
        {waiting ? <TypingDots label={writingLabel(lang)} /> : null}
        {error === null || readonly ? null : (
          <ChatNotice
            error={error}
            lang={lang}
            busy={busy}
            onRetry={() => void chat.retry()}
            onCarryOn={() => void chat.carryOnPractice()}
            canCarryOn={kind === 'ai'}
          />
        )}
        {result === undefined || checkinId === null ? null : (
          <View
            onLayout={(event) => {
              resultY.current = { id: checkinId, y: event.nativeEvent.layout.y };
              showNewest();
            }}
            testID="chat-result"
          >
            <FinishedCard
              result={result}
              lang={lang}
              busy={busy}
              unsaved={chat.unsaved}
              onOpenResult={() => onOpenResult(checkinId)}
              onStartNew={remembered === null ? onStartNew : undefined}
              onSaveAgain={() => void chat.retry()}
            />
          </View>
        )}
        {voiceNote === null ? null : <VoiceNoteCard note={voiceNote} lang={lang} />}
        {readonly ? (
          <View style={styles.readonly} testID="read-only">
            <Text>{remembered === null ? readOnlyNote(lang) : readOnlyInMemory(lang, remembered.name)}</Text>
            {remembered === null ? (
              <Button label={startNewCheckin(lang)} icon={PlusIcon} loading={busy} onPress={onStartNew} />
            ) : null}
          </View>
        ) : null}
        {kind === 'ai' && onReport !== undefined && lastKey !== -1 && !waiting ? (
          <Button label={aiReport(lang)} icon={FlagIcon} variant="ghost" onPress={onReport} />
        ) : null}
      </ScrollView>

      {red ? (
        <Band testID="emergency-bar">
          <CallButton lang={lang} />
        </Band>
      ) : status === 'chatting' && result === undefined ? (
        <Band>
          <Composer
            ref={composer}
            lang={lang}
            onSend={send}
            held={held}
            onNotice={sayNote}
            onListening={onListening}
            onVoiceStart={() => {
              setVoiceNote(null);
              void onVoiceStart?.().then((first) => first && sayNote('first'));
            }}
          />
        </Band>
      ) : (
        <SafeAreaView edges={['bottom']} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  pinned: { gap: tokens.space[1] },
  // It gives way first, so what stands under it is never pushed off the screen.
  thread: { flex: 1 },
  threadContent: { gap: tokens.space[2], paddingVertical: tokens.space[3] },
  readonly: { gap: tokens.space[2] },
});
