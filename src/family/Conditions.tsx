import { ScrollView, StyleSheet, View } from 'react-native';

import type { Lang } from '../domain/types';
import { conditionLabel } from '../i18n';
import { tokens } from '../theme/tokens';
import { Chip } from '../ui/Chip';
import { KinIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import type { TreeCopy } from './treeCopy';

type ConditionsProps = {
  conditions: string[];
  chosen: string | null;
  /** What the chosen one is noted as, in a sentence. */
  sentence: string | null;
  lang: Lang;
  words: TreeCopy;
  onChoose: (condition: string | null) => void;
};

/** The conditions noted in this family. Choosing one shows who it is noted for; choosing it again puts it away. */
export function Conditions({ conditions, chosen, sentence, lang, words, onChoose }: ConditionsProps) {
  return (
    <View style={styles.block}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.strip}>
        {conditions.map((condition) => (
          <Chip
            key={condition}
            icon={KinIcon}
            label={conditionLabel(condition, lang)}
            onPress={() => onChoose(condition === chosen ? null : condition)}
            selected={condition === chosen}
            tone="kin"
          />
        ))}
      </ScrollView>
      <View accessibilityLiveRegion="polite" style={styles.words}>
        {sentence === null ? <Text variant="caption" muted>{words.pickCondition}</Text> : <Text>{`${sentence} ${words.tellDoctor}`}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: tokens.space[1] },
  strip: { flexGrow: 0 },
  chips: { gap: tokens.space[1], paddingHorizontal: tokens.space[3] },
  words: { paddingHorizontal: tokens.space[3] },
});
