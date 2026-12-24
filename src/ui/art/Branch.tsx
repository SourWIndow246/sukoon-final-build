import { memo, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { leaf, limb, seeded, type Point } from './shapes';

type BranchProps = {
  /** How wide to draw it, in dp. It runs off both ends. */
  width: number;
  /** Another number, another branch: the bends and the leaves change. */
  seed?: number;
  /**
   * `across`: runs off both edges of the screen. `left` or `right`: comes in from that edge and
   * ends in a tip. `free`: both ends show.
   */
  ends?: 'across' | 'left' | 'right' | 'free';
};

/** Every branch is this tall, in dp, whatever its width. */
export const BRANCH_HEIGHT = 36;
/** Where the underside of the wood is, near enough, down from the top: things hang from here. */
export const BRANCH_LINE = 20;

const OVERRUN = 12;
const THICK = 12;
const THIN = 6;
/** The end of a branch that stops inside the picture. */
const TIP = 3;
/** One leaf for about this much wood. */
const LEAF_EVERY = 74;

type Ends = NonNullable<BranchProps['ends']>;

function drawBranch(width: number, seed: number, ends: Ends): { wood: string; grain: string; leaves: string } {
  const random = seeded(seed * 7919 + 13);
  const sway = () => BRANCH_LINE - 3 + (random() - 0.5) * 11;
  const leftShows = ends === 'right' || ends === 'free';
  const rightShows = ends === 'left' || ends === 'free';
  const thickLeft = ends === 'right' ? TIP : ends === 'free' ? THIN + 2 : THICK;
  const thickRight = rightShows ? TIP : ends === 'right' ? THICK : THIN;
  const from: Point = [leftShows ? THIN : -OVERRUN, BRANCH_LINE - 1 + random() * 3];
  const to: Point = [rightShows ? width - THIN : width + OVERRUN, BRANCH_LINE - 4 + random() * 4];
  const a: Point = [width * 0.3, sway()];
  const b: Point = [width * 0.68, sway()];
  const at = (t: number): Point => {
    const u = 1 - t;
    const mix = (k: 0 | 1) => u * u * u * from[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t * t * t * to[k];
    return [mix(0), mix(1)];
  };

  const count = Math.max(2, Math.round(width / LEAF_EVERY));
  let leaves = '';
  for (let i = 0; i < count; i++) {
    const t = (i + 0.35 + random() * 0.4) / count;
    const [x, y] = at(t);
    const half = (thickLeft + (thickRight - thickLeft) * t) / 2;
    // Two in three grow up from the branch, the rest hang under it.
    const above = i % 3 !== 2;
    const lean = (random() < 0.5 ? -1 : 1) * (10 + random() * 26);
    leaves += above
      ? leaf(x, y - half + 1.5, 12 + random() * 4, lean, 0.4)
      : leaf(x, y + half - 1.5, 11 + random() * 3, 180 - lean, 0.4);
  }
  const line = (offset: number) =>
    `M${from[0]} ${from[1] + offset}C${a[0]} ${a[1] + offset} ${b[0]} ${b[1] + offset} ${to[0]} ${to[1] + offset}`;
  return { wood: limb(from, a, b, to, thickLeft, thickRight), grain: ends === 'across' ? line(1.8) : '', leaves };
}

/** A branch across the screen, for faces to sit on and lanterns to hang from. Decoration only. */
export const Branch = memo(function Branch({ width, seed = 1, ends = 'across' }: BranchProps) {
  const { c } = useTheme();
  const { wood, grain, leaves } = useMemo(() => drawBranch(width, seed, ends), [width, seed, ends]);

  return (
    <Svg
      width={width}
      height={BRANCH_HEIGHT}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID="branch"
    >
      <Path d={wood} fill={c.bark} />
      {grain === '' ? null : <Path d={grain} fill="none" stroke={c.barkShade} strokeWidth={1.6} />}
      <Path d={leaves} fill={c.foliage3} />
    </Svg>
  );
});
