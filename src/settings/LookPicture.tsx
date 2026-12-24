import { memo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Polyline } from 'react-native-svg';

import type { ThemeMode } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { MARK } from '../ui/art/mark';
import { foliageMass } from '../ui/art/shapes';

/** The picture is drawn on this many units, and scales to whatever width it is given. */
export const LOOK_BOX = { width: 96, height: 72 };
const LEAVES = foliageMass([[4, 0, 24], [40, -8, 22], [76, -2, 24], [98, 8, 14]], 7, 7);
const NEAR_LEAVES = foliageMass([[-2, -6, 20], [92, -8, 18]], 21, 6);
const GROUND = 'M0 0H96V72H0Z';
const BAR = 'M0 62C20 58 34 64 52 61S82 59 96 62V72H0Z';
const BRANCH = 'M0 62C20 58 34 64 52 61S82 59 96 62';
const BUTTON = 'M24 43H70Q74 43 74 46V48Q74 55 67 55H22Q18 55 18 52V50Q18 43 24 43Z';
/** Below a line from corner to corner: the part of "Phone setting" that is light. */
const HALF = 'M96 0V72H0Z';

/** Home in small: its leaves, the lamp, a button and the tab bar, in the colours of one look. */
function Page({ mode }: { mode: 'dark' | 'light' }) {
  const p = tokens.color[mode];
  return (
    <>
      <Path d={GROUND} fill={p.bg} />
      <Path d={LEAVES} fill={p.foliage2} />
      <Path d={NEAR_LEAVES} fill={p.foliage3} />
      <G transform="translate(27 9) scale(0.165)">
        <Polyline
          points={MARK.roof}
          fill="none"
          stroke={mode === 'dark' ? p.text : p.accent}
          strokeWidth={MARK.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={MARK.light.cx} cy={MARK.light.cy} r={MARK.light.r} fill={p.glow} />
      </G>
      <Path d={BUTTON} fill={p.primary} />
      <Path d={BAR} fill={p.surface} />
      <Path d={BRANCH} fill="none" stroke={p.bark} strokeWidth={1.6} />
    </>
  );
}

/** What the app looks like in dark, in light, or half of each for "as the phone is". Decoration: the words are beside it. */
export const LookPicture = memo(function LookPicture({ mode }: { mode: ThemeMode }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${LOOK_BOX.width} ${LOOK_BOX.height}`}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`look-${mode}`}
    >
      {mode === 'system' ? (
        <>
          <Defs>
            <ClipPath id="look-half">
              <Path d={HALF} />
            </ClipPath>
          </Defs>
          <Page mode="dark" />
          <G clipPath="url(#look-half)">
            <Page mode="light" />
          </G>
        </>
      ) : (
        <Page mode={mode} />
      )}
    </Svg>
  );
});
