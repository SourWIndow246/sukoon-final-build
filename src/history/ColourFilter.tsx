import { StyleSheet, View } from 'react-native';

import type { Lang, Light } from '../domain/types';
import { tokens } from '../theme/tokens';
import { LIGHTS, LightBadge } from '../ui/art';
import { Text } from '../ui/Text';
import { FaceChip } from './FaceChip';
import { colourFilters } from './filters';
import { howTitle } from './historyCopy';

type ColourFilterProps = {
  /** The chosen colour, or undefined for all. */
  light: Light | undefined;
  lang: Lang;
  onSelect: (light: Light | undefined) => void;
};

// The smallest size at which the sign on a lamp is clear.
const LAMP = tokens.space[4] + tokens.space[0];

/** All, Care at home, Watch closely, Urgent: which check-ins to list, by the lamp that was lit. */
export function ColourFilter({ light, lang, onSelect }: ColourFilterProps) {
  return (
    <View style={styles.filter}>
      <Text variant="caption" muted>
        {howTitle(lang)}
      </Text>
      <View style={styles.row}>
        {colourFilters(lang).map((filter) => (
          <FaceChip
            key={filter.label}
            label={filter.label}
            picture={
              <View style={styles.lamps}>
                {(filter.light === undefined ? LIGHTS : [filter.light]).map((name, at) => (
                  <View key={name} style={at > 0 && styles.behind}>
                    <LightBadge light={name} size={LAMP} />
                  </View>
                ))}
              </View>
            }
            selected={filter.light === light}
            onPress={() => onSelect(filter.light)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filter: { gap: tokens.space[1] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  lamps: { flexDirection: 'row' },
  behind: { marginLeft: -LAMP / 2 },
});
