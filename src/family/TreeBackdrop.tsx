import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { dapple, foliageMass } from '../ui/art/shapes';

type Clump = readonly [x: number, y: number, r: number];

// The crown the family tree grows into, as drawn in docs/design/banyan. Only the two quietest greens,
// because the name of the page and the names of people stand in front of it.
const WIDTH = 360;
const HEIGHT = 330;
const FAR: Clump[] = [[40, 70, 96], [180, 30, 110], [320, 70, 96], [60, 190, 80], [300, 190, 82], [180, 150, 96], [20, 270, 50], [345, 268, 46]];
const NEAR: Clump[] = [[4, 150, 46], [92, 196, 44], [352, 140, 48], [262, 204, 44], [178, 206, 34], [26, 232, 40], [338, 226, 40], [-6, 60, 44], [368, 40, 46]];

let kept: { d: string; tone: 'foliage1' | 'foliage2' | 'foliage3'; opacity?: number }[] | undefined;
const layers = () =>
  (kept ??= [
    { d: foliageMass(FAR, 5, 20), tone: 'foliage1' },
    { d: dapple(FAR, 6, 16, 0.16), tone: 'foliage2', opacity: 0.5 },
    { d: foliageMass(NEAR, 11, 17), tone: 'foliage2' },
    { d: dapple(NEAR, 12, 15, 0.24), tone: 'foliage3', opacity: 0.3 },
  ]);

export const TreeBackdrop = memo(function TreeBackdrop({ width }: { width: number }) {
  const { c } = useTheme();
  return (
    <Svg
      width={width}
      height={(HEIGHT * width) / WIDTH}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID="tree-backdrop"
    >
      {layers().map(({ d, tone, opacity }) => (
        <Path key={tone + (opacity ?? '')} d={d} fill={c[tone]} fillOpacity={opacity} />
      ))}
    </Svg>
  );
});
