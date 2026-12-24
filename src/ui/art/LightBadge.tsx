import { memo } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

import type { Light } from '../../domain/types';
import { useTheme } from '../../theme/ThemeProvider';
import { SIGNS } from './signs';

type LightBadgeProps = {
  /** null is a check-in that was never finished: an empty ring. */
  light: Light | null;
  /** Width and height in dp. 28 and up shows the sign clearly; always put the word beside it. */
  size: number;
};

/** A lit lamp seen from the front, for lists: the same colours and signs as the lanterns. */
export const LightBadge = memo(function LightBadge({ light, size }: LightBadgeProps) {
  const { c } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`light-badge-${light ?? 'none'}`}
    >
      {light === null ? (
        <Circle cx={26} cy={26} r={22} fill="none" stroke={c.outline} strokeWidth={4} strokeDasharray="8 5.8" />
      ) : (
        <>
          <Circle cx={26} cy={26} r={26} fill={c.lantern} />
          <Circle cx={26} cy={26} r={21.5} fill={c[light]} />
          <G transform="translate(11.6 11.6) scale(0.9)">
            <Path d={SIGNS[light].d} fill={c.lantern} fillRule="evenodd" />
          </G>
        </>
      )}
    </Svg>
  );
});
