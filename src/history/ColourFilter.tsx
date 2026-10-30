import { StyleSheet, View } from 'react-native';

import type { Light } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Chip } from '../ui/Chip';
import { COLOUR_FILTERS } from './filters';

type ColourFilterProps = {
  /** The chosen colour, or undefined for all. */
  light: Light | undefined;
  onSelect: (light: Light | undefined) => void;
};

/** All, Care at home, Observe, Urgent: which colour of check-in to list. */
export function ColourFilter({ light, onSelect }: ColourFilterProps) {
  return (
    <View style={styles.row}>
      {COLOUR_FILTERS.map((filter) => (
        <Chip
          key={filter.label}
          label={filter.label}
          selected={filter.light === light}
          onPress={() => onSelect(filter.light)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
});
