import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';

import { ART, FACES, faceIndex, faceLabel, type Accessory, type FaceSpec } from './faces';

type FaceAvatarProps = {
  /** Which of the twelve faces (0 to 11). Other numbers wrap round. */
  face: number;
  /** Width and height in dp. Draws cleanly from 40 to 120. */
  size: number;
};

// Everything is drawn on a 100 by 100 canvas that scales to `size`. The head is drawn once, in
// adult coordinates; for a child it is scaled up and moved down a little so the head looks bigger
// against the shoulders.
const HEAD = { cx: 50, cy: 44 };
const CHILD_HEAD = { cy: 47.5, scale: 1.08 };
const SHOULDER_TOP = { child: 79.5, adult: 75 };

// The whole picture is then enlarged a little about a point low on the canvas, so the face fills
// the round frame and stays easy to read at 40 dp.
const ZOOM = 'translate(50 62) scale(1.1) translate(-50 -62)';

// Short hair: a cap over the forehead.
const CAP =
  'M 29.5 44 C 27 24, 39 17, 50 17 C 61 17, 73 24, 70.5 44 C 68.5 37.5, 66 33.5, 62 31.5 C 56 29.5, 44 29.5, 38 31.5 C 34 33.5, 31.5 37.5, 29.5 44 Z';

// Centre-parted hair that sweeps down either side of the forehead.
const PARTED =
  'M 29.5 46 C 26.5 23, 39 16.5, 50 16.5 C 61 16.5, 73.5 23, 70.5 46 C 67 38, 61 32.5, 50 27 C 39 32.5, 33 38, 29.5 46 Z';

const MOUSTACHE =
  'M 40.5 53.8 C 43 50.8, 47.8 51.4, 50 53.2 C 52.2 51.4, 57 50.8, 59.5 53.8 C 56.5 55.6, 52.6 55.2, 50 54.4 C 47.4 55.2, 43.5 55.6, 40.5 53.8 Z';

const BEARD =
  'M 30.8 48 C 30.2 62, 38.5 71, 50 71.5 C 61.5 71, 69.8 62, 69.2 48 C 67.2 55.5, 62.5 59.8, 57.5 60.2 C 54.5 58.4, 45.5 58.4, 42.5 60.2 C 37.5 59.8, 32.8 55.5, 30.8 48 Z';

// Little circles around the crown for curly hair.
const CURLS = Array.from({ length: 8 }, (_, i) => {
  const angle = ((200 + i * 20) * Math.PI) / 180;
  return { x: HEAD.cx + 21.5 * Math.cos(angle), y: 37 + 20 * Math.sin(angle) };
});

const LOOP = 6;

/** A braid hanging from (x, y), drawn as overlapping loops with a ribbon at the tip. */
function Braid({
  hair,
  ribbon,
  x,
  y,
  lean,
  length,
}: {
  hair: string;
  ribbon: string;
  x: number;
  y: number;
  /** Sideways drift per loop; negative leans left. */
  lean: number;
  length: number;
}) {
  const loops = Array.from({ length: Math.round(length / LOOP) }, (_, i) => i);
  return (
    <G>
      {loops.map((i) => {
        const cx = x + i * lean;
        const cy = y + i * LOOP;
        return (
          <G key={i}>
            <Ellipse
              cx={cx}
              cy={cy}
              rx={4.2 - i * 0.12}
              ry={4.4}
              fill={hair}
              stroke={ART.ink}
              strokeOpacity={0.25}
              strokeWidth={0.8}
            />
            <Path
              d={`M ${cx - 2.4} ${cy - 1.4} L ${cx} ${cy + 1.8} L ${cx + 2.4} ${cy - 1.4}`}
              fill="none"
              stroke={ART.ink}
              strokeLinecap="round"
              strokeOpacity={0.3}
              strokeWidth={0.9}
            />
          </G>
        );
      })}
      <Ellipse cx={x + loops.length * lean} cy={y + loops.length * LOOP + 1} rx={3.6} ry={2.8} fill={ribbon} />
    </G>
  );
}

/** Hair that shows behind the head and shoulders. */
function HairBehind({ spec }: { spec: FaceSpec }) {
  const { hair } = spec;
  switch (spec.hairStyle) {
    case 'curly':
      return (
        <G fill={hair}>
          {CURLS.map((curl, i) => (
            <Circle key={i} cx={curl.x} cy={curl.y} r={7.2} />
          ))}
        </G>
      );
    case 'bob':
      return (
        <Path
          fill={hair}
          d="M 27.5 46 C 24.5 22, 38 15.5, 50 15.5 C 62 15.5, 75.5 22, 72.5 46 L 73.5 64 C 73.5 69, 69 70.5, 65 68.5 L 35 68.5 C 31 70.5, 26.5 69, 26.5 64 Z"
        />
      );
    case 'long':
      return (
        <Path
          fill={hair}
          d="M 27 46 C 24 22, 38 15.5, 50 15.5 C 62 15.5, 76 22, 73 46 L 77 80 C 77 88, 23 88, 23 80 Z"
        />
      );
    case 'bun':
      return <Circle cx={50} cy={15.5} r={9.5} fill={hair} />;
    case 'bald-fringe':
      // Only the sides of the head carry hair; the face and ears are drawn over the inner edge.
      return (
        <G fill={hair}>
          <Path d="M 33.5 31 C 26.5 34, 25 45, 28 54 L 33 50 C 34.5 43, 34.5 36, 33.5 31 Z" />
          <Path d="M 66.5 31 C 73.5 34, 75 45, 72 54 L 67 50 C 65.5 43, 65.5 36, 66.5 31 Z" />
        </G>
      );
    default:
      return null;
  }
}

/** Hair that hangs over the shoulders. Drawn before the head, so it appears to come from behind it. */
function HairOverBody({ spec }: { spec: FaceSpec }) {
  const { hair, trim } = spec;
  switch (spec.hairStyle) {
    case 'plait':
      return <Braid hair={hair} ribbon={ART.bindi} x={31} y={52} lean={-1.2} length={30} />;
    case 'plaits':
      return (
        <>
          <Braid hair={hair} ribbon={trim} x={30} y={50} lean={-0.7} length={24} />
          <Braid hair={hair} ribbon={trim} x={70} y={50} lean={0.7} length={24} />
        </>
      );
    case 'long':
      return (
        <>
          <Path fill={hair} d="M 30 40 C 26 52, 26.5 66, 24 80 Q 31 85 38 79 C 35.5 68, 34.5 56, 33.5 44 Z" />
          <Path fill={hair} d="M 70 40 C 74 52, 73.5 66, 76 80 Q 69 85 62 79 C 64.5 68, 65.5 56, 66.5 44 Z" />
        </>
      );
    default:
      return null;
  }
}

/** Hair, headwear and bands on the head itself, drawn over the face. */
function HairFront({ spec }: { spec: FaceSpec }) {
  const { hair, trim } = spec;
  switch (spec.hairStyle) {
    case 'short':
    case 'curly':
      return <Path fill={hair} d={CAP} />;
    case 'bun':
    case 'plait':
    case 'plaits':
    case 'long':
      return <Path fill={hair} d={PARTED} />;
    case 'bob':
      return (
        <>
          <Path
            fill={hair}
            d="M 29.5 40 C 28.5 26, 39 19.5, 50 19.5 C 61 19.5, 71.5 26, 70.5 40 C 66 33, 58.5 30.5, 50 31 C 41.5 30.5, 34 33, 29.5 40 Z"
          />
          <Path d="M 31 31 C 38 21, 62 21, 69 31" fill="none" stroke={trim} strokeLinecap="round" strokeWidth={3} />
        </>
      );
    case 'bald-fringe':
      // No hair on top: a soft shine on the head and a faint forehead line instead.
      return (
        <>
          <Ellipse cx={44} cy={27.5} rx={6.5} ry={2.8} fill={ART.white} opacity={0.22} transform="rotate(-18 44 27.5)" />
          <Path
            d="M 43 31.5 Q 50 29.5 57 31.5"
            fill="none"
            stroke={ART.ink}
            strokeLinecap="round"
            strokeOpacity={0.14}
            strokeWidth={1.2}
          />
        </>
      );
    case 'turban':
      return (
        <>
          <Path
            fill={trim}
            d="M 28.5 42 C 26 22, 38 11.5, 50 11.5 C 62 11.5, 74 22, 71.5 42 C 69 36, 66 32.5, 62 30.5 C 56 28.5, 44 28.5, 38 30.5 C 34 32.5, 31 36, 28.5 42 Z"
          />
          <Path d="M 30.5 33 C 40 20, 60 20, 69.5 33" fill="none" stroke={ART.ink} strokeOpacity={0.2} strokeWidth={1.4} />
          <Path d="M 29.5 26.5 C 40 14.5, 60 14.5, 70.5 26.5" fill="none" stroke={ART.ink} strokeOpacity={0.2} strokeWidth={1.4} />
          <Circle cx={50} cy={23} r={2.2} fill={ART.gold} />
        </>
      );
  }
}

/** Shoulders, the neck and whatever is worn over them: dupatta, saree border or school collar. */
function Body({ spec, child }: { spec: FaceSpec; child: boolean }) {
  const has = (item: Accessory) => spec.accessories.includes(item);
  const top = child ? SHOULDER_TOP.child : SHOULDER_TOP.adult;
  return (
    <>
      <Path
        fill={spec.clothes}
        d={
          child
            ? 'M 12 100 C 14 88, 30 79.5, 50 79.5 C 70 79.5, 86 88, 88 100 Z'
            : 'M 6 100 C 8 84, 26 75, 50 75 C 74 75, 92 84, 94 100 Z'
        }
      />
      <Path
        fill={spec.skin}
        d={`M 43.5 58 L 56.5 58 L 57.5 ${top + 1} C 55 ${top + 6}, 45 ${top + 6}, 42.5 ${top + 1} Z`}
      />
      {has('dupatta') && (
        <Path
          fill={spec.trim}
          d={`M 6 100 C 8 ${top + 8}, 26 ${top}, 50 ${top} C 74 ${top}, 92 ${top + 8}, 94 100 L 82 100 C 80 ${top + 16}, 68 ${top + 9.5}, 50 ${top + 9.5} C 32 ${top + 9.5}, 20 ${top + 16}, 18 100 Z`}
        />
      )}
      {has('saree') && (
        <>
          <Path
            fill={ART.ink}
            fillOpacity={0.14}
            d={`M 38 ${top} C 56 ${top + 2}, 74 ${top + 10}, 90 100 L 58 100 C 54 ${top + 14}, 46 ${top + 6}, 38 ${top} Z`}
          />
          <Path
            d={`M 38 ${top} C 46 ${top + 6}, 54 ${top + 14}, 58 100`}
            fill="none"
            stroke={spec.trim}
            strokeLinecap="round"
            strokeWidth={3}
          />
        </>
      )}
      {has('school-collar') && (
        <>
          <Path
            fill={spec.trim}
            d={`M 36 ${top + 2} L 50 ${top + 16} L 64 ${top + 2} L 57 ${top - 1} L 50 ${top + 5} L 43 ${top - 1} Z`}
          />
          <Path
            fill={ART.tie}
            d={`M 50 ${top + 6} L 47.5 ${top + 10} L 49 100 L 51 100 L 52.5 ${top + 10} Z`}
          />
        </>
      )}
    </>
  );
}

/** Brows, eyes, nose, a gentle smile, facial hair, bindi and glasses. */
function Features({ spec }: { spec: FaceSpec }) {
  const has = (item: Accessory) => spec.accessories.includes(item);
  const bearded = has('beard');
  return (
    <>
      {/* Brows sit a little higher when glasses go over the eyes. */}
      <G transform={has('glasses') ? 'translate(0 -1.8)' : undefined}>
        <Path d="M 38.5 40.2 Q 42.8 37.8 47 40" fill="none" stroke={spec.hair} strokeLinecap="round" strokeWidth={1.8} />
        <Path d="M 53 40 Q 57.2 37.8 61.5 40.2" fill="none" stroke={spec.hair} strokeLinecap="round" strokeWidth={1.8} />
      </G>
      <Circle cx={42.8} cy={45.5} r={2.1} fill={ART.ink} />
      <Circle cx={57.2} cy={45.5} r={2.1} fill={ART.ink} />
      <Circle cx={43.5} cy={44.8} r={0.7} fill={ART.white} />
      <Circle cx={57.9} cy={44.8} r={0.7} fill={ART.white} />
      <Path
        d="M 49.2 48.5 Q 51.8 51.8 48.6 52"
        fill="none"
        stroke={ART.ink}
        strokeLinecap="round"
        strokeOpacity={0.3}
        strokeWidth={1.3}
      />
      {spec.ageGroup === 'elder' && (
        <Path
          d="M 37.5 51 Q 36 55.5 38.5 59 M 62.5 51 Q 64 55.5 61.5 59"
          fill="none"
          stroke={ART.ink}
          strokeLinecap="round"
          strokeOpacity={0.18}
          strokeWidth={1.2}
        />
      )}
      {bearded && <Path fill={spec.hair} d={BEARD} />}
      {has('moustache') && <Path fill={spec.hair} d={MOUSTACHE} />}
      {/* A beard hides the usual smile, so a pale one is drawn lower, on the beard. */}
      <Path
        d={bearded ? 'M 46 60.8 Q 50 63.6 54 60.8' : 'M 44.5 56.6 Q 50 61.2 55.5 56.6'}
        fill="none"
        stroke={bearded ? ART.white : ART.ink}
        strokeLinecap="round"
        strokeWidth={bearded ? 1.4 : 1.9}
      />
      {has('bindi') && <Circle cx={50} cy={33.5} r={1.9} fill={ART.bindi} />}
      {has('glasses') && (
        <>
          <Circle cx={42.8} cy={45.5} r={6.4} fill={ART.lens} fillOpacity={0.18} stroke={ART.frame} strokeWidth={1.6} />
          <Circle cx={57.2} cy={45.5} r={6.4} fill={ART.lens} fillOpacity={0.18} stroke={ART.frame} strokeWidth={1.6} />
          <Path d="M 49.2 45 Q 50 43.6 50.8 45" fill="none" stroke={ART.frame} strokeWidth={1.6} />
          <Path
            d="M 36.4 45 L 31.5 44.2 M 63.6 45 L 68.5 44.2"
            fill="none"
            stroke={ART.frame}
            strokeLinecap="round"
            strokeWidth={1.4}
          />
        </>
      )}
    </>
  );
}

/** One of the twelve familiar faces, in a soft round frame. Colours come from the face data. */
export const FaceAvatar = memo(function FaceAvatar({ face, size }: FaceAvatarProps) {
  const spec = FACES[faceIndex(face)];
  const child = spec.ageGroup === 'child';
  const headTransform = child
    ? `translate(${HEAD.cx} ${CHILD_HEAD.cy}) scale(${CHILD_HEAD.scale}) translate(${-HEAD.cx} ${-HEAD.cy})`
    : undefined;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={faceLabel(face)}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id="frame">
            <Circle cx={50} cy={50} r={50} />
          </ClipPath>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill={spec.background} />
        <G clipPath="url(#frame)">
          <G transform={ZOOM}>
            <G transform={headTransform}>
              <HairBehind spec={spec} />
            </G>
            <Body spec={spec} child={child} />
            <G transform={headTransform}>
              <HairOverBody spec={spec} />
              {/* A soft shadow under the chin, then ears, face and cheeks. */}
              <Ellipse cx={50} cy={67} rx={7} ry={4} fill={ART.ink} fillOpacity={0.14} />
              <Circle cx={30.2} cy={46} r={3.8} fill={spec.skin} />
              <Circle cx={69.8} cy={46} r={3.8} fill={spec.skin} />
              <Ellipse cx={50} cy={44} rx={19.5} ry={22} fill={spec.skin} />
              <Circle cx={37} cy={52.5} r={3.6} fill={ART.blush} fillOpacity={0.28} />
              <Circle cx={63} cy={52.5} r={3.6} fill={ART.blush} fillOpacity={0.28} />
              <HairFront spec={spec} />
              <Features spec={spec} />
            </G>
          </G>
        </G>
      </Svg>
    </View>
  );
});
