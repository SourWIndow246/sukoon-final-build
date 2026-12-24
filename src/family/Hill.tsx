import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

/** How far the ground comes up over the foot of the tree. */
export const HILL = 14;

/** The top edge of the ground under the tree, lying over what is above it. */
export function Hill({ width }: { width: number }) {
  const { c } = useTheme();
  return (
    <Svg
      accessibilityElementsHidden
      height={HILL}
      importantForAccessibility="no-hide-descendants"
      preserveAspectRatio="none"
      style={styles.hill}
      viewBox={`0 0 360 ${HILL}`}
      width={width}
    >
      <Path d={`M0 11C50 1 110 -1 160 5S290 12 360 2V${HILL}H0Z`} fill={c.surface} />
    </Svg>
  );
}

const styles = StyleSheet.create({ hill: { position: 'absolute', top: 1 - HILL, left: 0 } });
