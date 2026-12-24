import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { lightLabel } from '../domain/lightWords';
import type { Lang, TriageSuggestion } from '../domain/types';
import { NearestButton } from '../result/RedActions';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LightBadge } from '../ui/art';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PlusIcon, RetryIcon } from '../ui/icons';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { notSavedYet, seeFullResult, startNewCheckin, tryAgain } from './chatCopy';
import { ANSWER_GUARD_MS } from './useCareChat';

type FinishedCardProps = {
  result: TriageSuggestion;
  lang: Lang;
  /** A new check-in is being started, or the result is being saved again. */
  busy: boolean;
  /** A red that is on the screen and not on the phone yet. */
  unsaved: boolean;
  onOpenResult: () => void;
  /** Left out when nothing new can begin. */
  onStartNew?: () => void;
  onSaveAgain: () => void;
};

/** Red waits for nothing, not even to come in gently. */
function Arrive({ red, children }: { red: boolean; children: ReactNode }) {
  return red ? (
    <View style={styles.finished} testID="finished-card">
      {children}
    </View>
  ) : (
    <Rise index={0} style={styles.finished} testID="finished-card">
      {children}
    </Rise>
  );
}

/**
 * What the chat ends with: how it went in a word and a heading, the way to the full result, and a
 * fresh start. On red, Call 112 is not in here: it stands fixed at the foot of the screen.
 */
export function FinishedCard({ result, lang, busy, unsaved, onOpenResult, onStartNew, onSaveAgain }: FinishedCardProps) {
  const { icon } = useTheme();
  const red = result.light === 'red';
  const name = lightLabel(result.light, lang);
  // A red card appears at once, where the answer buttons were, so the second tap of a double tap on an
  // answer must not start a new chat over it.
  const shownAt = useRef(Date.now());
  const startNew = () => {
    if (red && Date.now() - shownAt.current < ANSWER_GUARD_MS) return;
    onStartNew?.();
  };

  return (
    <Arrive red={red}>
      <Card style={styles.card}>
        {/* First in the card: it has to be read before the person leaves. */}
        {unsaved ? (
          <View style={styles.unsaved} testID="not-saved">
            <Text accessibilityLiveRegion="assertive">{notSavedYet(lang)}</Text>
            <Button label={tryAgain(lang)} icon={RetryIcon} variant="ghost" loading={busy} onPress={onSaveAgain} />
          </View>
        ) : null}
        <View style={styles.word}>
          <LightBadge light={result.light} size={icon.large} />
          <Text variant="label" style={styles.name}>
            {name}
          </Text>
        </View>
        {result.heading === name ? null : (
          <Text variant="title" accessibilityRole="header">
            {result.heading}
          </Text>
        )}
        {red ? <NearestButton lang={lang} /> : null}
        {/* The full result is read from the phone, so there is no way to it before it is saved there. */}
        {unsaved ? null : (
          <Button
            label={seeFullResult(lang)}
            variant={red ? 'secondary' : 'primary'}
            disabled={busy}
            onPress={onOpenResult}
          />
        )}
      </Card>
      {onStartNew === undefined ? null : (
        <Button label={startNewCheckin(lang)} icon={PlusIcon} variant="ghost" disabled={busy} onPress={startNew} />
      )}
    </Arrive>
  );
}

const styles = StyleSheet.create({
  finished: { gap: tokens.space[2] },
  card: { gap: tokens.space[2] },
  word: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  name: { flex: 1 },
  unsaved: { gap: tokens.space[0] },
});
