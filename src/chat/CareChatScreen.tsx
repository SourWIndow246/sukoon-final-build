import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { PracticeEngine } from '../engine/PracticeEngine';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { ChatHeader } from './ChatHeader';
import { ChatThread } from './ChatThread';
import { PracticeBanner } from './PracticeBanner';
import { ResumePrompt } from './ResumePrompt';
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
export function CareChatScreen({ memberId }: { memberId: string }) {
  const router = useRouter();
  // One engine for each check-in. "Start a new check-in" hands the chat a fresh one.
  const [engine] = useState(() => new PracticeEngine());
  const chat = useCareChat(memberId, engine);

  // Normally there is a screen underneath to return to; a link straight to the chat has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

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
          <ChatHeader member={chat.member} onBack={close} />
          <PracticeBanner lang={chat.lang} />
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
            onStartNew={() => void chat.startNew(new PracticeEngine())}
          />
        )}
      </Screen>
    </KeyboardAware>
  );
}

const styles = StyleSheet.create({
  top: { gap: tokens.space[1], marginBottom: tokens.space[2] },
  problem: { gap: tokens.space[3] },
});
