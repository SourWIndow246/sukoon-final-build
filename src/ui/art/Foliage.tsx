import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { dapple, foliageMass } from './shapes';

export type FoliageVariant = 'crown' | 'corner' | 'quiet';

type FoliageProps = {
  /**
   * `crown`: the tree overhead, three layers deep, for Home and the family tree. `corner`: thick at
   * the top left, for a person's page. `quiet`: one faint layer, for behind the chat and a result.
   */
  variant: FoliageVariant;
  /** The space it covers in dp. It is drawn from the top and cut off at the edges. */
  width: number;
  height: number;
};

type Clump = readonly [x: number, y: number, r: number];
type Layer = { d: string; tone: 'foliage1' | 'foliage2' | 'foliage3'; opacity?: number };

/** The drawings are made for a phone 360 wide and scale to any other. */
const DRAWN_WIDTH = 360;

// Every leaf on a layer is one path, worked out the first time a screen needs it and then kept.
// Nothing here ever moves or is drawn again while a screen is up.
const CROWN_BACK: Clump[] = [[20, 10, 62], [110, -14, 70], [205, -10, 64], [300, 0, 78], [360, 70, 54], [-8, 96, 40]];
const CROWN_MIDDLE: Clump[] = [[-6, -4, 58], [92, -34, 64], [190, -36, 66], [356, 0, 58], [270, -34, 60]];
const CROWN_FRONT: Clump[] = [[-20, -22, 50], [150, -52, 60], [372, -20, 46], [330, -50, 60]];
const CORNER_BACK: Clump[] = [[20, 60, 86], [130, 10, 70], [-10, 180, 56], [230, -20, 64], [340, -10, 60]];
const CORNER_FRONT: Clump[] = [[-6, 40, 60], [70, 0, 54], [-20, 150, 40], [170, -34, 50]];
const QUIET: Clump[] = [[0, 0, 70], [120, -22, 64], [250, -20, 70], [360, 10, 66]];

const DRAW: Record<FoliageVariant, () => readonly Layer[]> = {
  crown: () => [
    { d: foliageMass(CROWN_BACK, 7, 17), tone: 'foliage1' },
    { d: dapple(CROWN_BACK, 8, 14, 0.16), tone: 'foliage2', opacity: 0.55 },
    { d: foliageMass(CROWN_MIDDLE, 21, 16), tone: 'foliage2' },
    { d: dapple(CROWN_MIDDLE, 22, 14, 0.2), tone: 'foliage3', opacity: 0.5 },
    { d: foliageMass(CROWN_FRONT, 33, 15), tone: 'foliage3' },
  ],
  corner: () => [
    { d: foliageMass(CORNER_BACK, 17, 18), tone: 'foliage1' },
    { d: foliageMass(CORNER_FRONT, 19, 16), tone: 'foliage2' },
    { d: dapple(CORNER_FRONT, 20, 14, 0.2), tone: 'foliage3', opacity: 0.4 },
  ],
  quiet: () => [{ d: foliageMass(QUIET, 9, 16), tone: 'foliage1' }],
};

const kept: Partial<Record<FoliageVariant, readonly Layer[]>> = {};
const layersOf = (variant: FoliageVariant) => (kept[variant] ??= DRAW[variant]());

/** Leaves behind the top of a screen. Decoration only: never behind reading text, never on a red result. */
export const Foliage = memo(function Foliage({ variant, width, height }: FoliageProps) {
  const { c } = useTheme();
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${DRAWN_WIDTH} ${(height * DRAWN_WIDTH) / width}`}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID={`foliage-${variant}`}
    >
      {layersOf(variant).map(({ d, tone, opacity }, i) => (
        <Path key={i} d={d} fill={c[tone]} fillOpacity={opacity} />
      ))}
    </Svg>
  );
});
