import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { leaf } from './shapes';

type SeverityLeafProps = {
  /** 0 a little, 1 more, 2 a lot. */
  level: 0 | 1 | 2;
  /** Width and height in dp. */
  size?: number;
};

/** Standing, leaning, drooping: how far the stem bends over is what says it, not the colour. */
const POSTURES = [
  { stem: 'M20 42V25', leaf: leaf(20, 27, 24, 0, 0.42) },
  { stem: 'M15 42C15 34 17 28 22 23', leaf: leaf(21, 24, 22, 58, 0.42) },
  { stem: 'M12 42C12 27 18 17 27 19', leaf: leaf(26, 18.5, 22, 146, 0.42) },
] as const;

/** A leaf beside each answer to "how bad is it?". Always with the words; hidden from screen readers. */
export const SeverityLeaf = memo(function SeverityLeaf({ level, size = tokens.touch }: SeverityLeafProps) {
  const { c } = useTheme();
  const posture = POSTURES[level];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`severity-leaf-${level}`}
    >
      <Path d={posture.stem} fill="none" stroke={c.bark} strokeWidth={3.2} strokeLinecap="round" />
      <Path d={posture.leaf} fill={level === 0 ? c.primary : c.outline} />
    </Svg>
  );
});
