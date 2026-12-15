import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { reportReplyUrl } from '../ai/reportReply';
import { useDb } from '../db/DbProvider';
import { CONTACT_EMAIL } from '../legal/links';
import { getMember } from '../db/members';
import { getSetting, setSetting } from '../db/settings';
import { SAVE_FAILED } from '../settings/settingsCopy';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useReadAloud } from '../voice/useReadAloud';
import { VOICE_TYPING_NOTE, noVoiceLine } from '../voice/voiceCopy';
import { firstVoiceUse } from '../voice/voiceNotice';
import { AiConsentSheet } from './AiConsentSheet';
import { ChatHeader } from './ChatHeader';
import { ChatThread } from './ChatThread';
import { AiBanner, PracticeBanner } from './PracticeBanner';
import { ResumePrompt } from './ResumePrompt';
import { makeEngine, needsAiConsent } from './engineChoice';
import { useCareChat } from './useCareChat';

type ProblemProps = { title: string; onBack: () => void; onRetry?: () => void; retrying?: boolean };

/** A plain message and the way out, for a chat that cannot open. */
function Problem({ title, onBack, onRetry, retrying = false }: ProblemProps) {
  return (
    <Screen>
      <View style={styles.problem}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {onRetry === undefined ? null : (
          <Button label="Try again" variant="secondary" loading={retrying} onPress={onRetry} />
        )}
        <Button label="Back" onPress={onBack} />
      </View>
    </Screen>
  );
}

/**
 * The care chat for one family member: a calm interview with a traffic-light box that stays dark
 * until the end. Everything said is saved as it happens, so leaving at any point is safe.
 */
function CareChat({ memberId, close }: { memberId: string; close: () => void }) {
  const router = useRouter();
  const db = useDb();
  const toast = useToast();
  const chat = useCareChat(memberId, makeEngine);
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
  const readAloud = useReadAloud({
    messages: chat.status === 'chatting' ? chat.messages : [],
    checkinId: chat.checkinId,
    auto: autoRead,
    onNoVoice: (locale) => toast.show(noVoiceLine(locale)),
  });

  async function toggleSpeaker() {
    const on = !autoRead;
    setAutoRead(on);
    if (on) void readAloud.readLatest();
    else readAloud.stop();
    try {
      await setSetting(db, 'readAloud', on ? 'on' : 'off');
    } catch {
      toast.show(SAVE_FAILED);
    }
  }

  // Report the latest AI reply (and the result, once there is one) by email. Nothing is sent unless
  // the person sends it from their email app.
  function reportLatest() {
    const latest = [...chat.messages].reverse().find((message) => message.role === 'assistant');
    const result = chat.result ? { light: chat.result.light, heading: chat.result.heading } : undefined;
    Linking.openURL(reportReplyUrl(latest?.text ?? '', result)).catch(() =>
      toast.show(`No email app found. Write to ${CONTACT_EMAIL}.`),
    );
  }

  if (chat.status === 'loading') return <Screen>{null}</Screen>;
  if (chat.status === 'missing') return <Problem title="We couldn't find this person." onBack={close} />;
  if (chat.status === 'failed') {
    return (
      <Problem
        title="Sorry, the chat could not open."
        onBack={close}
        onRetry={() => void chat.retry()}
        retrying={chat.busy}
      />
    );
  }

  return (
    // The composer stays above the keyboard, and the space is given back once the keyboard closes.
    <KeyboardAware testID="chat-keyboard-avoider">
      <Screen>
        <View style={styles.top}>
          <ChatHeader member={chat.member} lang={chat.lang} onBack={close} speaker={{ on: autoRead, onToggle: () => void toggleSpeaker() }} />
          {chat.kind === 'ai' ? <AiBanner lang={chat.lang} onReport={reportLatest} /> : <PracticeBanner lang={chat.lang} />}
        </View>
        {chat.status === 'resume' && chat.resumable !== null ? (
          <ResumePrompt
            complaint={chat.resumable.complaint}
            startedAt={chat.resumable.startedAt}
            busy={chat.busy}
            onContinue={() => void chat.continueLast()}
            onStartFresh={() => void chat.startFresh()}
          />
        ) : (
          <ChatThread
            chat={chat}
            onOpenResult={(checkinId) => router.push(`/result/${encodeURIComponent(checkinId)}`)}
            onStartNew={() => void chat.startNew()}
            onNotice={(text) => toast.show(text)}
            onVoiceStart={() => {
              // One voice at a time: Sukoon stops reading when the person starts speaking.
              readAloud.stop();
              void firstVoiceUse(db).then((first) => first && toast.show(VOICE_TYPING_NOTE));
            }}
          />
        )}
      </Screen>
    </KeyboardAware>
  );
}

/** Before the chat: `asking` while the one-time question about the smart chat is on the screen. */
type Gate = { step: 'checking' } | { step: 'asking' } | { step: 'open' };

/**
 * The care chat, behind one question. When the smart (AI) chat could be used and the person has not
 * yet said whether it may be, they are asked first, and nothing is sent anywhere until they allow
 * it. Both answers are saved; either way the chat then opens.
 */
export function CareChatScreen({ memberId }: { memberId: string }) {
  const db = useDb();
  const router = useRouter();
  const [gate, setGate] = useState<Gate>({ step: 'checking' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const settle = (next: Gate) => {
      if (alive) setGate(next);
    };
    (async () => {
      if (!(await needsAiConsent(db))) return settle({ step: 'open' });
      // A missing person needs no question: the chat says so.
      const member = await getMember(db, memberId);
      settle(member === null ? { step: 'open' } : { step: 'asking' });
    })().catch(() => settle({ step: 'open' })); // unreadable: the chat decides, and without the answer it is the practice chat
    return () => {
      alive = false;
    };
  }, [db, memberId]);

  // Normally there is a screen underneath to return to; a link straight to the chat has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  async function answer(choice: 'on' | 'off') {
    setSaving(true);
    setError(null);
    try {
      await setSetting(db, 'aiChat', choice);
    } catch {
      setSaving(false);
      // Declining sends nothing, so it can go on unsaved (and will be asked again). Allowing cannot.
      if (choice === 'on') return setError(SAVE_FAILED);
    }
    setSaving(false);
    setGate({ step: 'open' });
  }

  if (gate.step === 'open') return <CareChat memberId={memberId} close={close} />;
  return (
    <Screen>
      <AiConsentSheet
        visible={gate.step === 'asking'}
        busy={saving}
        error={error}
        onAllow={() => void answer('on')}
        onDecline={() => void answer('off')}
        onDismiss={close}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: tokens.space[1], marginBottom: tokens.space[2] },
  problem: { gap: tokens.space[3] },
});
