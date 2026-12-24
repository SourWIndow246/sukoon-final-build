// How each face is drawn, as a short list of flat shapes. Shapes that share a colour are joined into
// one path, so a face costs the phone as little as possible: a big family shows dozens at once.
// Everything is on a 100 by 100 canvas, with the head in the same place for everyone.

import { ART, type Accessory, type FaceSpec } from '../faces';
import { disc, oval } from './shapes';

export type Part = {
  d: string;
  fill?: string;
  fillOpacity?: number;
  fillRule?: 'evenodd';
  stroke?: string;
  strokeOpacity?: number;
  strokeWidth?: number;
};

export type FaceParts = {
  /** Hair and cloth behind the head, drawn first. */
  behind: Part[];
  body: Part[];
  /** Everything from the plaits over the shoulders to the glasses. */
  head: Part[];
  /** Moves and grows both head layers, for the very young. */
  headTransform?: string;
};

const CAP =
  'M29.5 44C27 24 39 17 50 17C61 17 73 24 70.5 44C68.5 37.5 66 33.5 62 31.5C56 29.5 44 29.5 38 31.5C34 33.5 31.5 37.5 29.5 44Z';
// Centre-parted hair that sweeps down either side of the forehead.
const PARTED =
  'M29.5 46C26.5 23 39 16.5 50 16.5C61 16.5 73.5 23 70.5 46C67 38 61 32.5 50 27C39 32.5 33 38 29.5 46Z';
const SIDE_PARTED =
  'M29.5 45C25.5 25 38 16 51 16C63.5 16 74 24 70.5 45C69.5 38 67.5 34 64 31C57 33.5 45.5 32 39.5 26.5C36 31 31.5 37 29.5 45Z';
const MOUSTACHE =
  'M40.5 53.8C43 50.8 47.8 51.4 50 53.2C52.2 51.4 57 50.8 59.5 53.8C56.5 55.6 52.6 55.2 50 54.4C47.4 55.2 43.5 55.6 40.5 53.8Z';
const BEARD =
  'M30.8 48C30.2 62 38.5 71 50 71.5C61.5 71 69.8 62 69.2 48C67.2 55.5 62.5 59.8 57.5 60.2C54.5 58.4 45.5 58.4 42.5 60.2C37.5 59.8 32.8 55.5 30.8 48Z';
const JAW = 'M31.2 52C32.5 61.5 40.5 66 50 66C59.5 66 67.5 61.5 68.8 52C66.5 57.5 62.5 58.5 58 58.3C54.5 55.8 45.5 55.8 42 58.3C37.5 58.5 33.5 57.5 31.2 52Z';

const CURLS = Array.from({ length: 8 }, (_, i) => {
  const angle = ((200 + i * 20) * Math.PI) / 180;
  return disc(50 + 21.5 * Math.cos(angle), 37 + 20 * Math.sin(angle), 7.2);
}).join('');

const LOOP = 6;
/** A braid hanging from (x, y): its loops as one path, the crossings on them as another, a ribbon. */
function braid(x: number, y: number, lean: number, length: number, hair: string, ribbon: string): Part[] {
  const count = Math.round(length / LOOP);
  let loops = '';
  let crossings = '';
  for (let i = 0; i < count; i++) {
    const cx = x + i * lean;
    const cy = y + i * LOOP;
    loops += oval(cx, cy, 4.4 - i * 0.12, 4.4);
    crossings += `M${(cx - 2.6).toFixed(1)} ${cy + 1}L${cx.toFixed(1)} ${cy + 3.6}L${(cx + 2.6).toFixed(1)} ${cy + 1}`;
  }
  return [
    { d: loops, fill: hair },
    { d: crossings, stroke: ART.ink, strokeOpacity: 0.35, strokeWidth: 1 },
    { d: oval(x + count * lean, y + count * LOOP + 1, 3.6, 2.8), fill: ribbon },
  ];
}

/** Cloth over the head that leaves the hair at the front showing, falling to both shoulders. */
const VEIL =
  'M23 48C19 19 36 10.5 50 10.5C64 10.5 81 19 77 48C78 62 83 74 88 90L12 90C17 74 22 62 23 48Z';
/** Its woven edge, exactly along the inside of the cloth. */
const VEIL_EDGE = 'M31.5 56C30.5 53 30 50 30 47C28 30 38 21 50 21C62 21 72 30 70 47C70 50 69.5 53 68.5 56';

function behind({ hairStyle, hair, trim }: FaceSpec): Part[] {
  switch (hairStyle) {
    case 'curly':
      return [{ d: CURLS, fill: hair }];
    case 'bob':
      return [
        {
          d: 'M27.5 46C24.5 22 38 15.5 50 15.5C62 15.5 75.5 22 72.5 46L73.5 64C73.5 69 69 70.5 65 68.5L35 68.5C31 70.5 26.5 69 26.5 64Z',
          fill: hair,
        },
      ];
    case 'cropped':
      return [
        { d: 'M27 44C24.5 22 38 14.5 50 14.5C62 14.5 75.5 22 73 44C74 52 73 58 69.5 60.5L30.5 60.5C27 58 26 52 27 44Z', fill: hair },
      ];
    case 'long':
      return [{ d: 'M27 46C24 22 38 15.5 50 15.5C62 15.5 76 22 73 46L77 80C77 88 23 88 23 80Z', fill: hair }];
    case 'bun':
      return [{ d: disc(50, 17, 9.2), fill: hair }];
    case 'patka':
      return [{ d: disc(50, 15, 6.8), fill: trim }];
    case 'bald-fringe':
      // Only the sides of the head carry hair; the face and ears are drawn over the inner edge.
      return [
        {
          d: 'M33.5 31C26.5 34 25 45 28 54L33 50C34.5 43 34.5 36 33.5 31ZM66.5 31C73.5 34 75 45 72 54L67 50C65.5 43 65.5 36 66.5 31Z',
          fill: hair,
        },
      ];
    case 'covered':
      return [
        { d: VEIL, fill: trim },
        { d: VEIL, fill: ART.ink, fillOpacity: 0.16 },
      ];
    default:
      return [];
  }
}

/** Shoulders, neck and what is worn over them. */
function body({ ageGroup, build, clothes, trim, skin, accessories }: FaceSpec): Part[] {
  const has = (item: Accessory) => accessories.includes(item);
  const small = ageGroup === 'child' && build !== 'teen';
  const top = small ? 79.5 : 75;
  const parts: Part[] = [];
  if (has('hood')) {
    parts.push({ d: `M29 ${top + 8}C30 ${top - 8} 70 ${top - 8} 71 ${top + 8}Z`, fill: trim });
  }
  parts.push(
    {
      d: small
        ? 'M12 100C14 88 30 79.5 50 79.5C70 79.5 86 88 88 100Z'
        : 'M6 100C8 84 26 75 50 75C74 75 92 84 94 100Z',
      fill: clothes,
    },
    { d: `M43.5 58L56.5 58L57.5 ${top + 1}C55 ${top + 6} 45 ${top + 6} 42.5 ${top + 1}Z`, fill: skin },
  );
  if (has('dupatta')) {
    parts.push({
      d: `M6 100C8 ${top + 8} 26 ${top} 50 ${top}C74 ${top} 92 ${top + 8} 94 100L82 100C80 ${top + 16} 68 ${top + 9.5} 50 ${top + 9.5}C32 ${top + 9.5} 20 ${top + 16} 18 100Z`,
      fill: trim,
    });
  }
  if (has('saree')) {
    parts.push(
      {
        d: `M38 ${top}C56 ${top + 2} 74 ${top + 10} 90 100L58 100C54 ${top + 14} 46 ${top + 6} 38 ${top}Z`,
        fill: ART.ink,
        fillOpacity: 0.14,
      },
      { d: `M38 ${top}C46 ${top + 6} 54 ${top + 14} 58 100`, stroke: trim, strokeWidth: 3 },
    );
  }
  if (has('school-collar') || has('collar')) {
    parts.push({
      d: `M36 ${top + 2}L50 ${top + 16}L64 ${top + 2}L57 ${top - 1}L50 ${top + 5}L43 ${top - 1}Z`,
      fill: trim,
    });
  }
  if (has('school-collar')) {
    parts.push({ d: `M50 ${top + 6}L47.5 ${top + 10}L49 100L51 100L52.5 ${top + 10}Z`, fill: ART.tie });
  }
  if (has('kurta')) {
    parts.push({ d: `M41 ${top + 1}C44 ${top + 7} 56 ${top + 7} 59 ${top + 1}M50 ${top + 6}V100`, stroke: trim, strokeWidth: 2.2 });
  }
  if (has('dungarees')) {
    parts.push({ d: `M30 82L37 100L63 100L70 82L64 80.5L60 90L40 90L36 80.5Z`, fill: trim });
  }
  return parts;
}

/** Hair that hangs over the shoulders, in front of the body but behind the face. */
function overShoulders({ hairStyle, hair, trim }: FaceSpec): Part[] {
  switch (hairStyle) {
    case 'plait':
      return braid(31, 52, -1.2, 30, hair, ART.bindi);
    case 'plaits':
      return [...braid(30, 50, -0.7, 24, hair, trim), ...braid(70, 50, 0.7, 24, hair, trim)];
    case 'long':
      return [
        {
          d: 'M30 40C26 52 26.5 66 24 80Q31 85 38 79C35.5 68 34.5 56 33.5 44ZM70 40C74 52 73.5 66 76 80Q69 85 62 79C64.5 68 65.5 56 66.5 44Z',
          fill: hair,
        },
      ];
    case 'covered':
      return [
        {
          d: 'M27 40C22 54 22 70 12 92L36 100C40 84 33 66 32 50ZM73 40C78 54 78 70 88 92L64 100C60 84 67 66 68 50Z',
          fill: trim,
        },
      ];
    default:
      return [];
  }
}

/** Hair, cloth and bands on the head itself, over the face. */
function onHead({ hairStyle, hair, trim, clothes, ageGroup, accessories }: FaceSpec): Part[] {
  switch (hairStyle) {
    case 'short':
    case 'curly':
      return [{ d: CAP, fill: hair }];
    case 'bun':
    case 'plait':
    case 'plaits':
    case 'long':
      return [{ d: PARTED, fill: hair }];
    case 'side-parted':
      return [{ d: SIDE_PARTED, fill: hair }];
    case 'cropped':
      return [
        {
          d: 'M29 49C26 24 39 16.5 50 16.5C61 16.5 74 24 71 49C70 41 67 35.5 62 31C55 37 41 38 33 36.5C31 40 29.8 44 29 49Z',
          fill: hair,
        },
      ];
    case 'quiff':
      return [
        {
          d: 'M30 43C27 28 30.5 17.5 41 13.5C53 9.5 67 12.5 70.5 22.5C72.8 29 71.5 37 70 43C68.8 37 67 33 64.5 30.5C54 32 44 30.5 37.5 27.5C34 32 31.5 37.5 30 43Z',
          fill: hair,
        },
      ];
    case 'fringe':
      return [
        {
          d: 'M28.5 45C25.5 22 38.5 15 50 15C61.5 15 74.5 22 71.5 45C70 41.5 68.8 38.5 67.8 36.5C57 38.5 43 38.5 32.2 36.5C31.2 38.5 30 41.5 28.5 45Z',
          fill: hair,
        },
      ];
    case 'bob':
      return [
        {
          d: 'M29.5 40C28.5 26 39 19.5 50 19.5C61 19.5 71.5 26 70.5 40C66 33 58.5 30.5 50 31C41.5 30.5 34 33 29.5 40Z',
          fill: hair,
        },
        { d: 'M31 31C38 21 62 21 69 31', stroke: trim, strokeWidth: 3 },
      ];
    case 'bald-fringe':
    case 'bald':
      // No hair on top: a soft shine on the head instead.
      return [{ d: 'M37.5 29.8C39 26.5 43 24.3 47 24.2C48.5 24.3 48.5 26 47 26.5C43.5 27.2 41 28.8 39.5 30.7C38.5 31.6 37 31 37.5 29.8Z', fill: ART.white, fillOpacity: 0.3 }];
    case 'turban':
      return [
        {
          d: 'M28.5 42C26 22 38 11.5 50 11.5C62 11.5 74 22 71.5 42C69 36 66 32.5 62 30.5C56 28.5 44 28.5 38 30.5C34 32.5 31 36 28.5 42Z',
          fill: trim,
        },
        { d: 'M30.5 33C40 20 60 20 69.5 33M29.5 26.5C40 14.5 60 14.5 70.5 26.5', stroke: ART.ink, strokeOpacity: 0.22, strokeWidth: 1.4 },
      ];
    case 'patka':
      return [
        { d: CAP, fill: trim },
        { d: 'M31 36C38 26 62 26 69 36M50 17C46 21 44 25 43.5 29M50 17C54 21 56 25 56.5 29', stroke: ART.ink, strokeOpacity: 0.22, strokeWidth: 1.4 },
      ];
    case 'headscarf':
      return [
        {
          d: `M24 47C21 20 37 12 50 12C63 12 79 20 76 47C77 60 83 70 86 84C74 97 26 97 14 84C17 70 23 60 24 47Z${oval(50, 46.8, 16.2, 19.4)}`,
          fill: trim,
          fillRule: 'evenodd',
        },
        { d: 'M35 35.5C39 26.5 61 26.5 65 35.5', stroke: clothes, strokeWidth: 2.4 },
        { d: 'M27 58C34 74 58 78 79 68M33 66C44 82 64 84 82 78', stroke: ART.ink, strokeOpacity: 0.2, strokeWidth: 1.6 },
      ];
    case 'covered':
      return [
        { d: PARTED, fill: hair },
        {
          d: 'M24.5 52C20.5 20 37 11 50 11C63 11 79.5 20 75.5 52L70 47C72 30 62 21 50 21C38 21 28 30 30 47Z',
          fill: trim,
        },
        { d: VEIL_EDGE, stroke: ageGroup === 'elder' ? ART.border : ART.gold, strokeWidth: 2.2 },
      ];
    case 'baby':
      return accessories.includes('bow')
        ? [
            { d: 'M33 34C37 23.5 63 23.5 67 34C60 28.5 40 28.5 33 34Z', fill: hair, fillOpacity: 0.75 },
            { d: 'M30.5 35C37 25.5 63 25.5 69.5 35', stroke: trim, strokeWidth: 2.6 },
            { d: `M50 26.5C44 20 38.5 21 39.5 26.5C40 31 45 30.5 50 27.5C55 30.5 60 31 60.5 26.5C61.5 21 56 20 50 26.5Z${disc(50, 27, 2.4)}`, fill: trim },
          ]
        : [
            { d: 'M30.5 40C28.5 27 38 21.5 50 21.5C62 21.5 71.5 27 69.5 40C68 34.5 65 31 61.5 30C58 32 54 31 51 29C46 32 41 31.5 38 30C34.5 31.5 32 35 30.5 40Z', fill: hair },
            { d: 'M49.5 23C46.5 18 49.5 14.5 53 16C55.5 17.3 54 20 52 19.5', stroke: hair, strokeWidth: 2.2 },
          ];
  }
}

/** Brows, eyes, nose, a gentle smile, facial hair, bindi and glasses. */
function features({ hair, hairStyle, ageGroup, build, accessories }: FaceSpec): Part[] {
  const has = (item: Accessory) => accessories.includes(item);
  const bearded = has('beard');
  const eye = build === 'baby' ? 2.9 : 2.4;
  const lift = has('glasses') ? 1.8 : 0;
  const brow = (y: number) => y - lift;
  const parts: Part[] = [
    {
      d: `M38.5 ${brow(40.2)}Q42.8 ${brow(37.8)} 47 ${brow(40)}M53 ${brow(40)}Q57.2 ${brow(37.8)} 61.5 ${brow(40.2)}`,
      stroke: hair,
      strokeOpacity: build === 'baby' ? 0.5 : 1,
      strokeWidth: build === 'baby' ? 1.4 : 1.9,
    },
    { d: disc(42.8, 45.5, eye) + disc(57.2, 45.5, eye), fill: ART.ink },
    { d: disc(43.7, 44.6, eye / 3) + disc(58.1, 44.6, eye / 3), fill: ART.white },
    {
      d: `M49.2 48.5Q51.8 51.8 48.6 52${ageGroup === 'elder' ? 'M37.5 51.5Q36 55.5 38.5 59M62.5 51.5Q64 55.5 61.5 59' : ''}`,
      stroke: ART.ink,
      strokeOpacity: 0.28,
      strokeWidth: 1.3,
    },
  ];
  if (has('stubble')) parts.push({ d: JAW, fill: hair, fillOpacity: 0.2 });
  if (bearded) parts.push({ d: BEARD, fill: hair });
  if (has('moustache')) parts.push({ d: MOUSTACHE, fill: hair });
  parts.push({
    d: bearded ? 'M46 60.8Q50 63.6 54 60.8' : 'M44 56.4Q50 61.8 56 56.4',
    // On a dark beard the smile is drawn pale, or it would not show.
    stroke: bearded && ageGroup !== 'elder' ? ART.white : ART.ink,
    strokeWidth: bearded ? 1.5 : 2,
  });
  if (has('bindi')) parts.push({ d: disc(50, hairStyle === 'covered' ? 34.5 : 33.5, 2), fill: ART.bindi });
  if (has('kajal-dot')) parts.push({ d: disc(61.5, 35.5, 1.9), fill: ART.ink });
  if (has('earrings')) parts.push({ d: disc(30, 51.5, 2) + disc(70, 51.5, 2), fill: ART.gold });
  if (has('glasses')) {
    parts.push(
      { d: disc(42.8, 45.5, 6.4) + disc(57.2, 45.5, 6.4), fill: ART.lens, fillOpacity: 0.2, stroke: ART.frame, strokeWidth: 1.6 },
      { d: 'M49.2 45Q50 43.6 50.8 45M36.4 45L31.5 44.2M63.6 45L68.5 44.2', stroke: ART.frame, strokeWidth: 1.6 },
    );
  }
  return parts;
}

/** Ears, face, cheeks and the shadow under the chin. */
function skinParts({ skin, build }: FaceSpec): Part[] {
  const round = build === 'baby' || build === 'toddler';
  return [
    { d: oval(50, 67, 7, 4), fill: ART.ink, fillOpacity: 0.14 },
    { d: disc(30.2, 46, 3.8) + disc(69.8, 46, 3.8) + (round ? oval(50, 44.5, 20.8, 21) : oval(50, 44, 19.5, 22)), fill: skin },
    { d: disc(37, 52.5, round ? 4.4 : 3.6) + disc(63, 52.5, round ? 4.4 : 3.6), fill: ART.blush, fillOpacity: 0.32 },
  ];
}

const HEAD = { x: 50, y: 44 };
/** How much bigger a young head is for its shoulders, and how far down it sits. */
const YOUNG = { child: { y: 47.5, scale: 1.08 }, toddler: { y: 50, scale: 1.15 }, baby: { y: 52.5, scale: 1.2 } };

function headTransform({ ageGroup, build }: FaceSpec): string | undefined {
  if (ageGroup !== 'child' || build === 'teen') return undefined;
  const { y, scale } = YOUNG[build ?? 'child'];
  return `translate(${HEAD.x} ${y}) scale(${scale}) translate(${-HEAD.x} ${-HEAD.y})`;
}

const drawn = new Map<FaceSpec, FaceParts>();

/** The shapes of a face, worked out the first time it is shown and kept. */
export function faceParts(spec: FaceSpec): FaceParts {
  let parts = drawn.get(spec);
  if (parts === undefined) {
    parts = {
      behind: behind(spec),
      body: body(spec),
      head: [...overShoulders(spec), ...skinParts(spec), ...onHead(spec), ...features(spec)],
      headTransform: headTransform(spec),
    };
    drawn.set(spec, parts);
  }
  return parts;
}
