import { memo } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { ageGroupOf, FACES, faceIndex, type AgeGroup } from '../faces';
import { faceParts, type Part } from './faceParts';
import { LEAF } from './shapes';

/**
 * What the line round the leaf says. `has`: this person has the condition being shown. `family`:
 * it runs in their family (dashed). `you`: this is you.
 */
export type LeafRing = 'none' | 'has' | 'family' | 'you';

type LeafAvatarProps = {
  /** Which face, from FACES. Other numbers wrap round. */
  face: number;
  /** Width in dp; the leaf is a little taller, `leafHeight(size)`. Draws cleanly from 40 to 140. */
  size: number;
  /** Sets how deep the green of the leaf is. Left out, it follows the face. */
  age?: number;
  ring?: LeafRing;
  /** Faded, for people the screen is not about just now. */
  quiet?: boolean;
  /** Read out by a screen reader. Leave it out wherever the name is written beside the face. */
  label?: string;
};

// The leaf is 100 by 100; the canvas leaves room round it for the ring, so a ring that comes or
// goes never changes the size of the face.
const VIEW = { x: -2, y: -6, width: 104, height: 112 };
const VIEW_BOX = `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`;
const RING_WIDTH = 11;
const RING_DASH = '16 13.5';

/** How tall a leaf of this width is. */
export function leafHeight(size: number): number {
  return (size * VIEW.height) / VIEW.width;
}

const VEINS =
  'M50 0V100M50 34C36 30 22 34 8 44M50 34C64 30 78 34 92 44M50 62C34 58 18 62 4 72M50 62C66 58 82 62 96 72';
const VEIN_OPACITY = 0.16;

// The person is enlarged a little about a point low on the leaf, so the face fills it and the
// shoulders run past its lower edge.
const ZOOM = 'translate(50 61) scale(1.1) translate(-50 -58)';

const { leafChild, leafAdult, leafElder, lantern: VEIN } = tokens.color.dark;
/** The same in both themes, so no theme is needed to draw a face. */
const LEAF_COLOUR: Record<AgeGroup, string> = { child: leafChild, adult: leafAdult, elder: leafElder };

const paint = (parts: Part[]) =>
  parts.map((part, i) => (
    <Path
      key={i}
      d={part.d}
      fill={part.fill ?? 'none'}
      fillOpacity={part.fillOpacity}
      fillRule={part.fillRule}
      stroke={part.stroke}
      strokeOpacity={part.strokeOpacity}
      strokeWidth={part.strokeWidth}
      strokeLinecap={part.stroke === undefined ? undefined : 'round'}
      strokeLinejoin={part.stroke === undefined ? undefined : 'round'}
    />
  ));

function Ring({ kind }: { kind: Exclude<LeafRing, 'none'> }) {
  const { c } = useTheme();
  return (
    <Path
      testID={`leaf-ring-${kind}`}
      d={LEAF}
      fill="none"
      stroke={kind === 'you' ? c.text : c.kin}
      strokeWidth={RING_WIDTH}
      strokeLinejoin="round"
      strokeDasharray={kind === 'family' ? RING_DASH : undefined}
    />
  );
}

/** A person: their face on a banyan leaf that deepens in colour with age. */
export const LeafAvatar = memo(function LeafAvatar({
  face,
  size,
  age,
  ring = 'none',
  quiet = false,
  label,
}: LeafAvatarProps) {
  const spec = FACES[faceIndex(face)];
  const { behind, body, head, headTransform } = faceParts(spec);
  const height = leafHeight(size);
  const leafColour = LEAF_COLOUR[age === undefined ? spec.ageGroup : ageGroupOf(age)];

  return (
    <View
      accessible={label !== undefined}
      accessibilityRole={label === undefined ? undefined : 'image'}
      accessibilityLabel={label}
      accessibilityElementsHidden={label === undefined}
      importantForAccessibility={label === undefined ? 'no-hide-descendants' : 'yes'}
      style={quiet ? { width: size, height, opacity: tokens.opacity.disabled } : { width: size, height }}
      testID="leaf-avatar"
    >
      <Svg width={size} height={height} viewBox={VIEW_BOX}>
        <Defs>
          <ClipPath id="leaf">
            <Path d={LEAF} />
          </ClipPath>
        </Defs>
        {ring === 'none' ? null : <Ring kind={ring} />}
        <Path d={LEAF} fill={leafColour} />
        <G clipPath="url(#leaf)">
          <Path d={VEINS} fill="none" stroke={VEIN} strokeOpacity={VEIN_OPACITY} strokeWidth={2} />
          <G transform={ZOOM}>
            {behind.length === 0 ? null : <G transform={headTransform}>{paint(behind)}</G>}
            {paint(body)}
            <G transform={headTransform}>{paint(head)}</G>
          </G>
        </G>
      </Svg>
    </View>
  );
});
