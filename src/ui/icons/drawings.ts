// Every icon in the app as path data on a 32 grid: `line` is stroked, `solid` is filled. Most have
// one solid part, a leaf, a fruit or a person's head, which is what makes them one family. In
// pictures of two people the solid one is the relative the words are about.

import { disc, leaf } from '../art/shapes';

export type Drawing = {
  /** Stroked with the icon's colour, round ends and corners. */
  line?: string;
  /** Filled with the accent, or the icon's colour when there is none. */
  solid?: string;
  /** Filled with the icon's colour; a shape inside another is a hole. */
  cut?: string;
  /** Gaps in the stroke, for the practice bubble. */
  dash?: string;
  /** A stroke other than the usual one, so a bare arrow or tick looks as strong as a full picture. */
  weight?: number;
};

export type IconDrawing = Drawing & { filled?: Drawing };

/** Head and shoulders standing on `foot`, filled: the relative an icon is about. */
function bust(x: number, foot: number, half: number): string {
  const head = half * 0.62;
  const neck = foot - half * 1.25;
  return (
    disc(x, neck - head - 0.9, head) +
    `M${x - half} ${foot}C${x - half} ${foot - half * 0.9} ${x - half * 0.6} ${neck} ${x} ${neck}S${x + half} ${foot - half * 0.9} ${x + half} ${foot}Z`
  );
}

/** The same person as an outline: whoever the relative belongs to. */
function outline(x: number, foot: number, half: number): string {
  const head = half * 0.52;
  const neck = foot - half * 1.1;
  return (
    disc(x, neck - head - 2.2, head) +
    `M${x - half} ${foot}C${x - half} ${foot - half * 0.9} ${x - half * 0.6} ${neck} ${x} ${neck}S${x + half} ${foot - half * 0.9} ${x + half} ${foot}`
  );
}

const BUBBLE =
  'M16 5C22.6 5 28 9.3 28 15S22.6 25 16 25c-1.5 0-2.9-.2-4.2-.6L5.5 27.5l1.7-5.4C5.2 20.3 4 17.8 4 15 4 9.3 9.4 5 16 5Z';

const GEAR = (() => {
  const teeth = 8;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const at = (r: number, off: number) => {
      const a = (((i * 360) / teeth + off) * Math.PI) / 180;
      return `${(16 + r * Math.sin(a)).toFixed(2)} ${(16 - r * Math.cos(a)).toFixed(2)}`;
    };
    d += `${i === 0 ? 'M' : 'L'}${at(9.2, -13)}L${at(12.4, -8.5)}L${at(12.4, 8.5)}L${at(9.2, 13)}`;
  }
  return `${d}Z`;
})();

/** Two leaves opening from one stem, as one shape so it can also be a hole. */
const SPROUT =
  'M16 21.4C11.2 21.2 8.9 17.6 9.5 12.4C12.9 12.5 15.1 13.8 16 16.2C16.9 13.8 19.1 12.5 22.5 12.4C23.1 17.6 20.8 21.2 16 21.4Z';

/** One stem for a family of three leaves. */
const STEMS = 'M16 28.5V16M16 25c-5 0-8.2-2.2-8.3-6.5M16 25c5 0 8.2-2.2 8.3-6.5';

const PAGE = 'M7 4.5h12l6 6v17H7Z';
const plus = (x: number, y: number, r: number) => `M${x} ${y - r}v${r * 2}M${x - r} ${y}h${r * 2}`;

export const DRAWINGS = {
  // The five tabs.
  home: {
    line: 'M4 16.2 16 5.6l12 10.6M7.6 13.6v12.8h16.8V13.6',
    solid: disc(16, 19.4, 3.5),
    filled: {
      line: 'M4 16.2 16 5.6l12 10.6M7.6 13.6v12.8h16.8V13.6',
      cut: `M7.6 13 16 5.6l8.4 7.4v13.4H7.6Z${disc(16, 19, 3.6)}`,
    },
  },
  family: {
    line: `${STEMS}${leaf(7.4, 19, 10.5, -16, 0.42)}${leaf(24.6, 19, 10.5, 16, 0.42)}`,
    solid: leaf(16, 16, 13, 0, 0.42),
    filled: {
      line: STEMS,
      solid: leaf(16, 15.6, 13.2, 0, 0.42) + leaf(7.4, 19.6, 12.2, -18, 0.42) + leaf(24.6, 19.6, 12.2, 18, 0.42),
    },
  },
  chat: {
    line: BUBBLE,
    solid: SPROUT,
    filled: { line: BUBBLE, cut: BUBBLE + SPROUT },
  },
  history: {
    line: 'M8 8.7A11 11 0 1 0 16 5.5M16 11v5.7l4 2.5',
    solid: leaf(18, 5.5, 10.5, -88, 0.42),
    filled: {
      // No stroke: its round end stood proud of the fill and left a step beside the leaf.
      solid: leaf(18, 5.5, 10.5, -88, 0.42),
      cut: `${disc(16, 16.5, 12.2)}M14.7 11a1.3 1.3 0 0 1 2.6 0v5l3.5 2.2a1.3 1.3 0 0 1-1.4 2.2l-4.1-2.6a1.3 1.3 0 0 1-.6-1.1Z`,
    },
  },
  settings: {
    line: GEAR,
    solid: disc(16, 16, 3.5),
    filled: { line: GEAR, cut: GEAR + disc(16, 16, 3.8) },
  },

  // The chat.
  ai: {
    line: 'M16 8.5V5M10.5 8.5h11a6 6 0 0 1 6 6v3a6 6 0 0 1-6 6H15l-5.5 4.3v-4.4a6 6 0 0 1-5-5.9v-3a6 6 0 0 1 6-6Z',
    solid: disc(16, 4.4, 2) + disc(11.8, 16, 2.1) + disc(20.2, 16, 2.1),
  },
  practice: {
    line: BUBBLE,
    dash: '3.4 4.3',
    solid: disc(10.6, 15, 1.8) + disc(16, 15, 1.8) + disc(21.4, 15, 1.8),
  },
  mic: {
    line: 'M6.5 15.5a9.5 9.5 0 0 0 19 0M16 25v3.5',
    solid: 'M11.5 8.5a4.5 4.5 0 0 1 9 0v6a4.5 4.5 0 0 1-9 0Z',
  },
  micOn: {
    line: 'M8.7 15.5a7.3 7.3 0 0 0 14.6 0M16 23v5M4 10.5v8M28 10.5v8',
    solid: 'M12 7.8a4 4 0 0 1 8 0v7.2a4 4 0 0 1-8 0Z',
  },
  speakerOn: {
    line: 'M5 12.5v7h4.5l6.5 5.5V7l-6.5 5.5ZM20.5 12a5.5 5.5 0 0 1 0 8M24 8.5a10.5 10.5 0 0 1 0 15',
    solid: 'M5 12.5v7h4.5l6.5 5.5V7l-6.5 5.5Z',
  },
  speakerOff: {
    line: 'M4.5 12.5v7H9l6.5 5.5V7L9 12.5ZM20.5 12.5l7 7M27.5 12.5l-7 7',
    solid: 'M4.5 12.5v7H9l6.5 5.5V7L9 12.5Z',
  },
  send: { line: 'M5 16 27 5l-6.5 22-5-8.5Z', solid: 'M27 5 15.5 18.5 5 16Z' },

  // Papers and medicine.
  prescription: {
    line: `${PAGE}M12 22.8V11.3h3.8a3.1 3.1 0 0 1 0 6.2H12M15 17.5l5.6 5.6M20.6 17.9l-5 5.2`,
  },
  prescriptionAdd: {
    line: `M13.5 27.5H6V4.5h11l6 6v3.5M11 12.5h5.5M11 17.5h3${plus(23, 22.8, 4.7)}`,
  },
  prescriptionRead: {
    line: 'M12.5 27.5H6V4.5h11l6 6v1M11 12.5h4M11 17.5h1.5M27.8 27.5l-3.4-3.4M25.8 20.2a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  },
  doctorPage: {
    line: `M20.5 25v2.5h-15v-23h9.5l5.5 5.5v5.5M13 20.3h14.5M23.3 15.8l4.5 4.5-4.5 4.5${plus(11, 13, 2.6)}`,
  },
  medicine: {
    line: 'M6.6 25.4a6.3 6.3 0 0 1 0-8.9l9.9-9.9a6.3 6.3 0 0 1 8.9 8.9l-9.9 9.9a6.3 6.3 0 0 1-8.9 0ZM11.6 11.6l8.8 8.8',
    solid: 'M6.6 25.4a6.3 6.3 0 0 1 0-8.9l5-4.9 8.8 8.8-4.9 5a6.3 6.3 0 0 1-8.9 0Z',
  },
  vaccine: {
    line: 'M4.5 27.5 9 23M7 20l5 5L23 14l-5-5ZM16 7l9 9M20.5 11.5 25 7M22 4l6 6',
    solid: 'M7 20l5 5 5.5-5.5-5-5Z',
  },
  blood: {
    line: 'M16 4c5 6 8.8 10.2 8.8 15.2a8.8 8.8 0 0 1-17.6 0C7.2 14.2 11 10 16 4Z',
    solid: 'M14.6 14.5h2.8v3.2h3.2v2.8h-3.2v3.2h-2.8v-3.2h-3.2v-2.8h3.2Z',
  },
  allergy: {
    line: [0, 72, 144, 216, 288]
      .map((a) => {
        const r = (a * Math.PI) / 180;
        return leaf(16 + Math.sin(r) * 4.6, 16.5 - Math.cos(r) * 4.6, 8.6, a, 0.44);
      })
      .join(''),
    solid: disc(16, 16.5, 2.6),
  },
  doctor: {
    line: 'M8 4.5H5.5V12a6 6 0 0 0 12 0V4.5H15M11.5 18v3.5a6 6 0 0 0 12 0V18',
    solid: disc(23.5, 14.5, 3.6),
  },
  temperature: {
    line: 'M10 18V7.5a3.5 3.5 0 0 1 7 0V18a6 6 0 1 1-7 0ZM13.5 12v9M21 8h3.5M21 13h3.5',
    solid: disc(13.5, 22.8, 3),
  },
  water: {
    line: 'M7 5.5h18l-2.3 22H9.3Z',
    solid: 'M8 14.5c2.7-1.8 5.3-1.8 8 0s5.3 1.8 8 0L22.7 27.5H9.3Z',
  },
  weight: {
    line: 'M5 9.5A4.5 4.5 0 0 1 9.5 5h13A4.5 4.5 0 0 1 27 9.5v13a4.5 4.5 0 0 1-4.5 4.5h-13A4.5 4.5 0 0 1 5 22.5ZM9.8 16a6.2 6.2 0 0 1 12.4 0ZM16 15.5l2-3.2',
  },
  height: {
    line: 'M6 4.5v23M6 4.5h5M6 12.2h3.5M6 19.8h3.5M6 27.5h5',
    solid:
      disc(21, 7.4, 3.6) +
      'M19 12.3h4a4 4 0 0 1 4 4v3.4a1.5 1.5 0 0 1-1.5 1.5h-.5v5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-5h-.5a1.5 1.5 0 0 1-1.5-1.5v-3.4a4 4 0 0 1 4-4Z',
  },
  bag: {
    line: 'M5.5 12h21l-1.7 15.5H7.2ZM11 16v-6.5a5 5 0 0 1 10 0V16',
  },

  // Family.
  kin: {
    line: 'M16.5 5c-.5 5-4.5 7-5.5 11.5M16.5 5c.5 5 4.5 8 5.5 13M27.3 22.5a4.8 4.8 0 1 1-9.6 0 4.8 4.8 0 0 1 9.6 0Z',
    solid: disc(10.5, 21.5, 5.9) + leaf(17, 5.5, 10.5, 82, 0.42),
  },
  tree: {
    line: 'M16 28V13M16 21.5c-5 0-9-2-9-7M16 21.5c5 0 9-2 9-7M10.5 28h11',
    solid: disc(16, 8, 4.2) + disc(7, 12.2, 3.7) + disc(25, 12.2, 3.7),
  },
  list: {
    line: 'M12.5 7.5h15M12.5 16h15M12.5 24.5h15',
    solid: disc(6, 7.5, 2.3) + disc(6, 16, 2.3) + disc(6, 24.5, 2.3),
  },
  addPerson: {
    line: `M4 26.5c.5-5.7 4-8.8 9-8.8 1.7 0 3.2.4 4.5 1${plus(24, 21.5, 4.7)}`,
    solid: disc(13, 9.8, 5),
  },
  partner: {
    line: outline(8.8, 27, 5.3),
    solid:
      bust(23, 28, 6.2) +
      'M16 11.5c-3-2.2-4-3.5-4-5a2.05 2.05 0 0 1 4-.9 2.05 2.05 0 0 1 4 .9c0 1.5-1 2.8-4 5Z',
  },
  parent: {
    line: outline(24, 25.3, 4.2),
    solid: bust(11, 26.3, 8),
  },
  child: {
    line: outline(11, 25, 7.2),
    solid: bust(24.5, 26, 4.6),
  },
  sibling: {
    line: `${outline(8.8, 27, 5.2)}M8.8 8V6.5a2 2 0 0 1 2-2h10.4a2 2 0 0 1 2 2V8`,
    solid: bust(23.2, 28, 6),
  },
  findMe: {
    line: 'M24 16a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 8V4M16 28v-4M8 16H4M28 16h-4',
    solid: disc(16, 16, 3.4),
  },
  fit: {
    line: 'M4.5 11.5v-7h7M20.5 4.5h7v7M27.5 20.5v7h-7M11.5 27.5h-7v-7M16 23v-6M13 23h6',
    solid: disc(16, 13, 4.8),
  },
  search: { line: 'M22 13.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM20 20l7.5 7.5' },
  zoomIn: {
    line: `M22 13.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM20 20l7.5 7.5${plus(13.5, 13.5, 3.6)}`,
  },
  zoomOut: { line: 'M22 13.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM20 20l7.5 7.5M9.9 13.5h7.2' },

  // Safety.
  eye: {
    line: 'M3.5 16C7 10 11 7.3 16 7.3S25 10 28.5 16C25 22 21 24.7 16 24.7S7 22 3.5 16Z',
    solid: disc(16, 16, 4.2),
  },
  call: {
    line: 'M10.5 4.5 14 11l-3 3c1.6 3.2 3.8 5.4 7 7l3-3 6.5 3.5c-.3 3.5-2.5 6-5.5 6C13.5 27.5 4.5 18.5 4.5 10c0-3 2.5-5.2 6-5.5Z',
    solid: 'M10.5 4.5 14 11l-3 3c1.6 3.2 3.8 5.4 7 7l3-3 6.5 3.5c-.3 3.5-2.5 6-5.5 6C13.5 27.5 4.5 18.5 4.5 10c0-3 2.5-5.2 6-5.5Z',
  },
  hospital: {
    line: 'M6.5 27.5v-23h19v23M3.5 27.5h25M13.5 27.5v-4.5h5v4.5',
    solid: 'M14.3 8h3.4v3.3H21v3.4h-3.3V18h-3.4v-3.3H11v-3.4h3.3Z',
  },
  warning: { line: 'M16 5 28.5 26.5h-25ZM16 12.8v6', solid: disc(16, 22.6, 1.6) },
  info: { line: 'M27.5 16a11.5 11.5 0 1 1-23 0 11.5 11.5 0 0 1 23 0ZM16 15.5v7', solid: disc(16, 10.4, 1.7) },
  clock: { line: 'M27.5 16a11.5 11.5 0 1 1-23 0 11.5 11.5 0 0 1 23 0ZM16 9v7.3l4.5 2.7' },
  lock: {
    line: 'M6.5 14h19v13.5h-19ZM10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14M16 20.5v2.5',
    solid: disc(16, 19.8, 2.1),
  },
  backup: {
    line: 'M20.5 24v3.5h-15v-23h9.5l5.5 5.5v5.5M13.5 20h14M23.3 15.5l4.5 4.5-4.5 4.5M9.7 12v-1.2a2 2 0 0 1 4 0V12',
    solid: 'M8.5 12h6.4v4.6H8.5Z',
  },
  restore: {
    line: 'M20.5 24v3.5h-15v-23h9.5l5.5 5.5v5.5M13.5 20h14M18 15.5 13.5 20l4.5 4.5M9.7 12v-1.2a2 2 0 0 1 4 0V12',
    solid: 'M8.5 12h6.4v4.6H8.5Z',
  },

  // Plain ones.
  camera: {
    line: 'M4 10h6l2-3.5h8l2 3.5h6v16H4ZM21.3 17.5a5.3 5.3 0 1 1-10.6 0 5.3 5.3 0 0 1 10.6 0Z',
    solid: disc(16, 17.5, 2.1),
  },
  gallery: {
    line: 'M4.5 10h19v17h-19ZM9.5 5h18v16M5 24.5l5.5-5 3.5 3 4-4.5 5 5',
    solid: disc(10.3, 15, 1.9),
  },
  edit: { line: 'M6 26l1.5-6L21 6.5l4.5 4.5L12 24.5Z', solid: 'M6 26l1.5-6 4.5 4.5Z' },
  sun: {
    line: 'M16 4v2.3M16 25.7V28M4 16h2.3M25.7 16H28M7.5 7.5l1.7 1.7M22.8 22.8l1.7 1.7M24.5 7.5l-1.7 1.7M9.2 22.8l-1.7 1.7',
    solid: disc(16, 16, 5.8),
  },
  moon: { line: 'M26.5 19.3A11 11 0 1 1 12.7 5.5a8.7 8.7 0 0 0 13.8 13.8Z', solid: disc(23, 8, 2) },
  weather: {
    line: 'M9.3 27h12.7a4.9 4.9 0 0 0 .5-9.8 7 7 0 0 0-13.5 1.3 4.3 4.3 0 0 0 .3 8.5ZM20.5 3v1.5M28.8 11h-1.5M26.4 5.1l-1.1 1.1',
    solid: 'M15.3 11.5a5.2 5.2 0 1 1 9.7 2.5 9.5 9.5 0 0 0-9.7-2.5Z',
  },
  back: { line: 'M21 6 11 16l10 10', weight: 3 },
  forward: { line: 'M11 6l10 10-10 10', weight: 3 },
  check: { line: 'M5.5 17l7 7L26.5 8.5', weight: 3 },
  plus: { line: plus(16, 16, 10.5), weight: 3 },
  close: { line: 'M7.5 7.5l17 17M24.5 7.5l-17 17', weight: 3 },
  trash: { line: 'M5 9h22M12 9V5h8v4M7.8 9l1.4 18.5h13.6L24.2 9M13.3 14.5v7.5M18.7 14.5v7.5' },
  logout: { line: 'M18 5H6.5v22H18M13 16h14.5M22.8 11.2l4.7 4.8-4.7 4.8' },
  retry: { line: 'M26.5 13.5A10.8 10.8 0 1 0 26.8 17M27 6v7.5h-7.5' },
  flag: { line: 'M7 28V5M7 5.5c6-2 9.5 2.5 18.5 0v12c-9 2.5-12.5-2-18.5 0', solid: 'M7 5.5c6-2 9.5 2.5 18.5 0v12c-9 2.5-12.5-2-18.5 0Z' },
  language: {
    line: 'M4.5 8.5C6.5 5.8 11 6.3 11 9.4c0 2.3-2 3-3.8 3 2.3 0 4.4.9 4.4 3.5 0 3.6-5.1 4.2-7.3 1.3M11 12.4h5M16 5v13.5M13 5h6M18 27.5 22.7 15.5l4.8 12M19.7 23.7h6',
  },
  textSize: { line: 'M3.5 25.5l4-9.5 4 9.5M5 22.3h5M13.5 25.5 20.8 6l7.3 19.5M16 19h9.6' },
  share: {
    line: 'M8 16l15-8.5M8 16l15 8.5',
    solid: disc(8, 16, 3.8) + disc(23.5, 7.2, 3.8) + disc(23.5, 24.8, 3.8),
  },
} satisfies Record<string, IconDrawing>;

export type IconName = keyof typeof DRAWINGS;
