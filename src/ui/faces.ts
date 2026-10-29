// Illustration colours: this file is the one place hex values may live outside the theme tokens.

export type AgeGroup = 'child' | 'adult' | 'elder';

export type HairStyle =
  | 'short'
  | 'curly'
  | 'bob'
  | 'long'
  | 'plait'
  | 'plaits'
  | 'bun'
  | 'bald-fringe'
  | 'turban';

export type Accessory =
  | 'bindi'
  | 'glasses'
  | 'beard'
  | 'moustache'
  | 'dupatta'
  | 'saree'
  | 'school-collar';

export type FaceSpec = {
  /** Plain words for a screen reader, after "Face 3:". */
  label: string;
  ageGroup: AgeGroup;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  accessories: Accessory[];
  /** The top the person wears. */
  clothes: string;
  /** The second clothing colour: collar, dupatta, saree border, turban, hair ribbon or band. */
  trim: string;
  /** The soft round backdrop behind the shoulders. */
  background: string;
};

/** Colours shared by every face: features, small ornaments and shading. */
export const ART = {
  ink: '#2B1B14',
  white: '#FFFFFF',
  blush: '#E2776C',
  bindi: '#C42B2B',
  gold: '#E3B04B',
  lens: '#FFFFFF',
  frame: '#3B2A22',
  tie: '#2F4A7A',
} as const;

// The twelve familiar faces, ordered so the picker alternates age and gender. Skin runs from
// light wheatish to deep brown. Numbers in labels start at 1; the list index starts at 0.
export const FACES: FaceSpec[] = [
  {
    label: 'boy in a school shirt',
    ageGroup: 'child',
    skin: '#EDC29B',
    hair: '#2B1B14',
    hairStyle: 'short',
    accessories: ['school-collar'],
    clothes: '#4A78B5',
    trim: '#FFFFFF',
    background: '#D9E8F5',
  },
  {
    label: 'girl with two plaits',
    ageGroup: 'child',
    skin: '#DDA77A',
    hair: '#231713',
    hairStyle: 'plaits',
    accessories: [],
    clothes: '#E58AA0',
    trim: '#F4C542',
    background: '#FBE3DD',
  },
  {
    label: 'man with a moustache',
    ageGroup: 'adult',
    skin: '#CC9566',
    hair: '#1F1511',
    hairStyle: 'short',
    accessories: ['moustache'],
    clothes: '#6F9A62',
    trim: '#E9EFD9',
    background: '#E6EFD6',
  },
  {
    label: 'woman with long hair, a bindi and a dupatta',
    ageGroup: 'adult',
    skin: '#E0AE86',
    hair: '#1E1410',
    hairStyle: 'long',
    accessories: ['bindi', 'dupatta'],
    clothes: '#C4566B',
    trim: '#2F8F83',
    background: '#FCEBCF',
  },
  {
    label: 'man with a turban and beard',
    ageGroup: 'adult',
    skin: '#B87A4B',
    hair: '#1E1612',
    hairStyle: 'turban',
    accessories: ['beard', 'moustache'],
    clothes: '#3E6C8E',
    trim: '#E6853A',
    background: '#E6E0F2',
  },
  {
    label: 'woman with glasses and a bun',
    ageGroup: 'adult',
    skin: '#CF9A6E',
    hair: '#2A1A14',
    hairStyle: 'bun',
    accessories: ['glasses', 'saree'],
    clothes: '#2F7D6B',
    trim: '#E3B04B',
    background: '#F7DDE3',
  },
  {
    label: 'grandfather with glasses and a white moustache',
    ageGroup: 'elder',
    skin: '#C58E62',
    hair: '#E4E4E0',
    hairStyle: 'bald-fringe',
    accessories: ['glasses', 'moustache'],
    clothes: '#A65F4B',
    trim: '#D9A28F',
    background: '#E8DAC6',
  },
  {
    label: 'grandmother with glasses and a grey bun',
    ageGroup: 'elder',
    skin: '#D6A57B',
    hair: '#CFCFCB',
    hairStyle: 'bun',
    accessories: ['glasses', 'bindi', 'saree'],
    clothes: '#8A5BA3',
    trim: '#E3B04B',
    background: '#FBE9CC',
  },
  {
    label: 'grandfather with a white beard',
    ageGroup: 'elder',
    skin: '#8F5A35',
    hair: '#ECECE8',
    hairStyle: 'short',
    accessories: ['beard', 'moustache'],
    clothes: '#D18B3F',
    trim: '#F3D9A8',
    background: '#D9E6F4',
  },
  {
    label: 'grandmother with a long grey plait',
    ageGroup: 'elder',
    skin: '#B9835A',
    hair: '#BDBDB9',
    hairStyle: 'plait',
    accessories: ['bindi', 'dupatta'],
    clothes: '#5C7FB8',
    trim: '#F0C560',
    background: '#F0E2F0',
  },
  {
    label: 'boy with curly hair',
    ageGroup: 'child',
    skin: '#7A4A2B',
    hair: '#17100C',
    hairStyle: 'curly',
    accessories: [],
    clothes: '#F0B648',
    trim: '#F7D98A',
    background: '#D6EEE1',
  },
  {
    label: 'girl with a short bob',
    ageGroup: 'child',
    skin: '#E8BC94',
    hair: '#3A2418',
    hairStyle: 'bob',
    accessories: ['bindi'],
    clothes: '#8A6FC4',
    trim: '#F27D72',
    background: '#FFE8C6',
  },
];

/** Which face a number stands for: out-of-range numbers wrap round, so any saved number works. */
export function faceIndex(face: number): number {
  if (!Number.isFinite(face)) return 0;
  const count = FACES.length;
  return ((Math.trunc(face) % count) + count) % count;
}

/** Spoken name for a face, such as "Face 3: man with a moustache". Numbers start at 1. */
export function faceLabel(face: number): string {
  const index = faceIndex(face);
  return `Face ${index + 1}: ${FACES[index].label}`;
}
