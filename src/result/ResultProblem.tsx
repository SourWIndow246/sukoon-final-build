import { StyleSheet, View } from 'react-native';

import type { Lang } from '../domain/types';
import { tokens } from '../theme/tokens';
import { LanternRow } from '../ui/art';
import { Button, type ButtonIcon } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { CallButton, EmergencyCall } from './RedActions';
import { backLabel } from './resultCopy';

type ResultProblemProps = {
  title: string;
  lang: Lang;
  /** The main thing to do next, when there is one: try again, or go on with the chat. */
  action?: { label: string; onPress: () => void; busy?: boolean; icon?: ButtonIcon };
  /**
   * The check-in may have ended in a red that could not be saved, so Call 112 comes first and is the only
   * filled button.
   */
  maybeRed?: boolean;
  onBack: () => void;
};

/**
 * A plain message and the way out, for a result that cannot be shown. Nobody knows here how the person
 * is, so there is a quiet way to 112 too.
 */
export function ResultProblem({ title, lang, action, maybeRed = false, onBack }: ResultProblemProps) {
  return (
    <Screen scroll>
      <View style={styles.problem}>
        {maybeRed ? <CallButton lang={lang} /> : null}
        <LanternRow light={null} lang={lang} compact decorative />
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {action === undefined ? null : (
          <Button
            label={action.label}
            icon={action.icon}
            variant={maybeRed ? 'secondary' : 'primary'}
            loading={action.busy}
            onPress={action.onPress}
          />
        )}
        <Button label={backLabel(lang)} variant={action === undefined ? 'primary' : 'secondary'} onPress={onBack} />
        {maybeRed ? null : (
          <View style={styles.emergency}>
            <EmergencyCall lang={lang} />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3], paddingTop: tokens.space[4] },
  emergency: { marginTop: tokens.space[4] },
});
