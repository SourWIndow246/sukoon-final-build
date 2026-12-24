import { useEffect, useState, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';

import { reportReplyUrl } from '../ai/reportReply';
import { useDb } from '../db/DbProvider';
import { getMember } from '../db/members';
import { getSetting, setSetting } from '../db/settings';
import { useLang } from '../i18n';
import { CONTACT_EMAIL } from '../legal/links';
import { EmergencyCall } from '../result/RedActions';
import { tokens } from '../theme/tokens';
import { Foliage } from '../ui/art';
import { Button } from '../ui/Button';
import { RetryIcon } from '../ui/icons';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { TypingDots } from '../ui/TypingDots';
import { useOpenOnce } from '../ui/useOpenOnce';
import { useReadAloud } from '../voice/useReadAloud';
import { noVoiceLine } from '../voice/voiceCopy';
import { firstVoiceUse } from '../voice/voiceNotice';
import { AiConsentSheet } from './AiConsentSheet';
import { ChatHeader } from './ChatHeader';
import { ChatThread } from './ChatThread';
import { ResumePrompt } from './ResumePrompt';
import { makeEngine, needsAiConsent } from './engineChoice';
import {
  backLabel,
  chatDidNotOpen,
  choiceNotSaved,
  noEmailApp,
  personNotFound,
  readingAloud,
  tryAgain,
  writingLabel,
} from './chatCopy';
import { useCareChat } from './useCareChat';

type ProblemProps = { title: string; onBack: () => void; onRetry?: () => void; retrying?: boolean };

/** A plain message and the ways out, for a chat that cannot open: also for someone who cannot wait. */
function Problem({ title, onBack, onRetry, retrying = false }: ProblemProps) {
  const lang = useLang();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.problem}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {onRetry === undefined ? null : (
          <Button label={tryAgain(lang)} icon={RetryIcon} loading={retrying} onPress={onRetry} />
        )}
        <Button label={backLabel(lang)} variant={onRetry === undefined ? 'primary' : 'secondary'} onPress={onBack} />
        <EmergencyCall lang={lang} />
      </ScrollView>
    </Screen>
  );
}

/** Leaves over the top of the page; the header stands in them. */
const CANOPY = tokens.touch * 2;

/** The page of every chat, opening or open. `bare` leaves out the leaves: nothing decorates a red. */
function Frame({ bare = false, children }: { bare?: boolean; children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    // The composer stays above the keyboard, and the space is given back once the keyboard closes.
    <KeyboardAware testID="chat-keyboard-avoider">
      <Screen
        edges={['top', 'left', 'right']}
        backdrop={bare ? undefined : <Foliage variant="quiet" width={width} height={CANOPY} />}
      >
        {children}
      </Screen>
    </KeyboardAware>
  );
}

type CareChatProps = { memberId: string; checkinId?: string; close: () => void };

/**
 * The care chat for one family member: a calm interview under three lanterns that stay dark until the
 * end. Everything said is saved as it happens, so leaving at any point is safe.
 */
function CareChat({ memberId, checkinId, close }: CareChatProps) {
  const router = useRouter();
  const once = useOpenOnce();
  const db = useDb();
  const toast = useToast();
  const appLang = useLang();
  // A red that arrives after the person has left this chat brings them to its result.
  const chat = useCareChat(memberId, makeEngine, checkinId, (id) => router.push(`/result/${encodeURIComponent(id)}`));
  const { lang, status } = chat;
  // The speaker at the top: off until turned on, and remembered for the next chat.
  const [autoRead, setAutoRead] = useState(false);
  useEffect(() => {
    let alive = true;
    void getSetting(db, 'readAloud')
      .then((value) => alive && setAutoRead(value === 'on'))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [db]);
  // Nothing is read out into an open microphone. A result is: the text box, and its microphone with it,
  // go the moment there is one.
  const [listening, setListening] = useState(false);
  const readAloud = useReadAloud({
    messages: status === 'chatting' ? chat.messages : [],
    checkinId: chat.checkinId,
    auto: autoRead && (!listening || chat.result !== undefined),
    onNoVoice: (locale) => toast.show(noVoiceLine(locale, lang)),
  });

  async function toggleSpeaker() {
    const on = !autoRead;
    setAutoRead(on);
    if (on) {
      toast.show(readingAloud(lang));
      if (!listening) void readAloud.readLatest();
    } else {
      readAloud.stop();
    }
    try {
      await setSetting(db, 'readAloud', on ? 'on' : 'off');
    } catch {
      toast.show(choiceNotSaved(lang), 'error');
    }
  }

  // Report the latest AI reply (and the result, once there is one) by email. Nothing is sent unless
  // the person sends it from their email app.
  function reportLatest() {
    const latest = [...chat.messages].reverse().find((message) => message.role === 'assistant');
    const result = chat.result ? { light: chat.result.light, heading: chat.result.heading } : undefined;
    Linking.openURL(reportReplyUrl(latest?.text ?? '', result)).catch(() =>
      toast.show(noEmailApp(lang, CONTACT_EMAIL), 'error'),
    );
  }

  if (status === 'missing') return <Problem title={personNotFound(appLang)} onBack={close} />;
  if (status === 'failed') {
    return (
      <Problem
        title={chatDidNotOpen(appLang)}
        onBack={close}
        onRetry={() => void chat.retry()}
        retrying={chat.busy}
      />
    );
  }

  return (
    <Frame bare={chat.result?.light === 'red'}>
      <ChatHeader
        member={chat.member}
        lang={lang}
        onBack={close}
        speaker={status === 'chatting' ? { on: autoRead, onToggle: () => void toggleSpeaker() } : undefined}
      />
      {status === 'resume' && chat.resumable !== null ? (
        <ResumePrompt
          lang={lang}
          complaint={chat.resumable.complaint}
          startedAt={chat.resumable.startedAt}
          busy={chat.busy}
          onContinue={() => void chat.continueLast()}
          onStartFresh={() => void chat.startFresh()}
        />
      ) : (
        <ChatThread
          chat={chat}
          onOpenResult={(id) => once(() => router.push(`/result/${encodeURIComponent(id)}`))}
          onStartNew={() => void chat.startNew()}
          onReport={reportLatest}
          onListening={setListening}
          onVoiceStart={() => {
            // One voice at a time: Sukoon stops reading when the person starts speaking.
            readAloud.stop();
            return firstVoiceUse(db);
          }}
        />
      )}
    </Frame>
  );
}

/** Before the chat: `asking` while the one-time question about the smart chat is on the screen. */
type Gate = 'checking' | 'asking' | 'open';

type CareChatScreenProps = {
  memberId: string;
  /** One unfinished check-in in particular, from a row in History. Without it, the newest is offered. */
  checkinId?: string;
};

/**
 * The care chat, behind one question. When the smart (AI) chat could be used and the person has not
 * yet said whether it may be, they are asked first, and nothing is sent anywhere until they allow
 * it. Both answers are saved; either way the chat then opens.
 */
export function CareChatScreen({ memberId, checkinId }: CareChatScreenProps) {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const lang = useLang();
  const [gate, setGate] = useState<Gate>('checking');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const settle = (next: Gate) => {
      if (alive) setGate(next);
    };
    (async () => {
      if (!(await needsAiConsent(db))) return settle('open');
      // A missing person needs no question: the chat says so. Nor does one who has died: nothing is sent.
      const member = await getMember(db, memberId);
      settle(member === null || member.passedAway ? 'open' : 'asking');
    })().catch(() => settle('open')); // unreadable: the chat decides, and without the answer it is the practice chat
    return () => {
      alive = false;
    };
  }, [db, memberId]);

  // Normally there is a screen underneath to return to; a link straight to the chat has none.
  const close = () => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family')));

  async function answer(choice: 'on' | 'off') {
    setSaving(true);
    setError(null);
    try {
      await setSetting(db, 'aiChat', choice);
    } catch {
      setSaving(false);
      // Declining sends nothing, so it can go on unsaved (and will be asked again). Allowing cannot.
      if (choice === 'on') return setError(choiceNotSaved(lang));
    }
    setSaving(false);
    setGate('open');
  }

  return (
    <>
      {gate === 'open' ? (
        <CareChat memberId={memberId} checkinId={checkinId} close={close} />
      ) : (
        <Frame>
          <ChatHeader member={null} lang={lang} onBack={close} />
          {gate === 'checking' ? (
            <View style={styles.opening}>
              <TypingDots label={writingLabel(lang)} />
            </View>
          ) : null}
        </Frame>
      )}
      {/* Beside the chat, not in place of it, so that it slides away over the chat that is opening. */}
      <AiConsentSheet
        visible={gate === 'asking'}
        lang={lang}
        busy={saving}
        error={error}
        onAllow={() => void answer('on')}
        onDecline={() => void answer('off')}
        onDismiss={close}
      />
    </>
  );
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[2], paddingBottom: tokens.space[4] },
  opening: { paddingTop: tokens.space[4] },
});
