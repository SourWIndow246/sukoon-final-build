import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { leaf } from '../ui/art/shapes';

/** The width of the column the vine grows in: a face, with a little room. */
export const VINE_COLUMN = tokens.touch + tokens.space[1];

const WOOD = 12;
// One piece of vine, stretched to the height of its row. Every piece starts and ends in the same place, so
// the rows join into one vine however tall each is.
const BENDS = [
  'M3.6 0C1 33 6 67 3.6 100H8.4C10.8 67 5.8 33 8.4 0Z',
  'M3.6 0C6 33 1 67 3.6 100H8.4C5.8 67 10.8 33 8.4 0Z',
];

type VineProps = {
  bend?: boolean;
  /** It stops half-way down, behind the last face. */
  last?: boolean;
};

/** A piece of the vine that History hangs on, behind one row. Decoration only. */
export const Vine = memo(function Vine({ bend = false, last = false }: VineProps) {
  const { c } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.vine, last && styles.last]}
      testID="vine"
    >
      <Svg width={WOOD} height="100%" viewBox={`0 0 ${WOOD} 100`} preserveAspectRatio="none">
        <Path d={BENDS[bend ? 1 : 0]} fill={c.bark} />
      </Svg>
    </View>
  );
});

const SPRIG = { width: VINE_COLUMN, height: tokens.space[4] };
const SPRIG_LEAVES =
  leaf(SPRIG.width / 2, SPRIG.height - 2, 22, -58, 0.4) + leaf(SPRIG.width / 2, SPRIG.height - 6, 19, 52, 0.4);

/** Two young leaves where a new day begins. */
export const Sprig = memo(function Sprig() {
  const { c } = useTheme();
  return (
    <Svg
      width={SPRIG.width}
      height={SPRIG.height}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={SPRIG_LEAVES} fill={c.leafAdult} />
    </Svg>
  );
});

const styles = StyleSheet.create({
  vine: { position: 'absolute', top: 0, bottom: 0, left: (VINE_COLUMN - WOOD) / 2, width: WOOD },
  last: { bottom: '50%' },
});
