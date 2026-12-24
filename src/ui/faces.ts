// Illustration colours: this file is the one place hex values may live outside the theme tokens.

import type { Gender, Lang } from '../domain/types';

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
  | 'turban'
  | 'side-parted'
  | 'cropped'
  | 'quiff'
  | 'fringe'
  | 'bald'
  | 'patka'
  | 'headscarf'
  | 'covered'
  | 'baby';

export type Accessory =
  | 'bindi'
  | 'glasses'
  | 'beard'
  | 'moustache'
  | 'dupatta'
  | 'saree'
  | 'school-collar'
  | 'collar'
  | 'kurta'
  | 'dungarees'
  | 'hood'
  | 'stubble'
  | 'earrings'
  | 'bow'
  | 'kajal-dot';

export type FaceSpec = {
  /** Plain words for a screen reader, after "Face 3:". Never a religion, only what is drawn. */
  label: string;
  hindi: string;
  hinglish: string;
  ageGroup: AgeGroup;
  /** Rounder, with a bigger head for the shoulders, for the very young. */
  build?: 'baby' | 'toddler' | 'teen';
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  accessories: Accessory[];
  /** The top the person wears. */
  clothes: string;
  /** The second clothing colour: collar, dupatta, saree border, turban, hair ribbon or band. */
  trim: string;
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
  /** The woven edge of a plain cotton veil. */
  border: '#B5503C',
} as const;

// The faces. A saved person holds a position in this list, so new faces only ever go at the end.
// Skin runs from light wheatish to deep brown. Numbers in labels start at 1; the list starts at 0.
export const FACES: FaceSpec[] = [
  {
    label: 'boy in a school shirt',
    hindi: 'स्कूल की शर्ट में लड़का',
    hinglish: 'school shirt mein ladka',
    ageGroup: 'child',
    skin: '#EDC29B',
    hair: '#2B1B14',
    hairStyle: 'short',
    accessories: ['school-collar'],
    clothes: '#4A78B5',
    trim: '#FFFFFF',
  },
  {
    label: 'girl with two plaits',
    hindi: 'दो चोटियों वाली लड़की',
    hinglish: 'do chotiyon wali ladki',
    ageGroup: 'child',
    skin: '#DDA77A',
    hair: '#231713',
    hairStyle: 'plaits',
    accessories: [],
    clothes: '#E58AA0',
    trim: '#F4C542',
  },
  {
    label: 'man with a moustache',
    hindi: 'मूँछों वाला आदमी',
    hinglish: 'moochhon wala aadmi',
    ageGroup: 'adult',
    skin: '#CC9566',
    hair: '#1F1511',
    hairStyle: 'short',
    accessories: ['moustache'],
    clothes: '#6F9A62',
    trim: '#E9EFD9',
  },
  {
    label: 'woman with long hair, a bindi and a dupatta',
    hindi: 'लंबे बाल, बिंदी और दुपट्टे वाली महिला',
    hinglish: 'lambe baal, bindi aur dupatte wali mahila',
    ageGroup: 'adult',
    skin: '#E0AE86',
    hair: '#1E1410',
    hairStyle: 'long',
    accessories: ['bindi', 'dupatta'],
    clothes: '#C4566B',
    trim: '#2F8F83',
  },
  {
    label: 'man with a turban and beard',
    hindi: 'पगड़ी और दाढ़ी वाला आदमी',
    hinglish: 'pagdi aur daadhi wala aadmi',
    ageGroup: 'adult',
    skin: '#B87A4B',
    hair: '#1E1612',
    hairStyle: 'turban',
    accessories: ['beard', 'moustache'],
    clothes: '#3E6C8E',
    trim: '#E6853A',
  },
  {
    label: 'woman with glasses and a bun',
    hindi: 'चश्मे और जूड़े वाली महिला',
    hinglish: 'chashme aur joode wali mahila',
    ageGroup: 'adult',
    skin: '#CF9A6E',
    hair: '#2A1A14',
    hairStyle: 'bun',
    accessories: ['glasses', 'saree'],
    clothes: '#2F7D6B',
    trim: '#E3B04B',
  },
  {
    label: 'grandfather with glasses and a white moustache',
    hindi: 'चश्मे और सफ़ेद मूँछों वाले बुज़ुर्ग',
    hinglish: 'chashme aur safed moochhon wale buzurg',
    ageGroup: 'elder',
    skin: '#C58E62',
    hair: '#E4E4E0',
    hairStyle: 'bald-fringe',
    accessories: ['glasses', 'moustache'],
    clothes: '#A65F4B',
    trim: '#D9A28F',
  },
  {
    label: 'grandmother with glasses and a grey bun',
    hindi: 'चश्मे और सफ़ेद जूड़े वाली बुज़ुर्ग महिला',
    hinglish: 'chashme aur safed joode wali buzurg mahila',
    ageGroup: 'elder',
    skin: '#D6A57B',
    hair: '#CFCFCB',
    hairStyle: 'bun',
    accessories: ['glasses', 'bindi', 'saree'],
    clothes: '#8A5BA3',
    trim: '#E3B04B',
  },
  {
    label: 'grandfather with a white beard',
    hindi: 'सफ़ेद दाढ़ी वाले बुज़ुर्ग',
    hinglish: 'safed daadhi wale buzurg',
    ageGroup: 'elder',
    skin: '#8F5A35',
    hair: '#ECECE8',
    hairStyle: 'short',
    accessories: ['beard', 'moustache'],
    clothes: '#D18B3F',
    trim: '#F3D9A8',
  },
  {
    label: 'grandmother with a long grey plait',
    hindi: 'लंबी सफ़ेद चोटी वाली बुज़ुर्ग महिला',
    hinglish: 'lambi safed choti wali buzurg mahila',
    ageGroup: 'elder',
    skin: '#B9835A',
    hair: '#BDBDB9',
    hairStyle: 'plait',
    accessories: ['bindi', 'dupatta'],
    clothes: '#5C7FB8',
    trim: '#F0C560',
  },
  {
    label: 'boy with curly hair',
    hindi: 'घुँघराले बालों वाला लड़का',
    hinglish: 'ghunghrale baalon wala ladka',
    ageGroup: 'child',
    skin: '#7A4A2B',
    hair: '#17100C',
    hairStyle: 'curly',
    accessories: [],
    clothes: '#F0B648',
    trim: '#F7D98A',
  },
  {
    label: 'girl with a short bob',
    hindi: 'छोटे बालों वाली लड़की',
    hinglish: 'chhote baalon wali ladki',
    ageGroup: 'child',
    skin: '#E8BC94',
    hair: '#3A2418',
    hairStyle: 'bob',
    accessories: ['bindi'],
    clothes: '#8A6FC4',
    trim: '#F27D72',
  },
  {
    label: 'grandfather with grey hair and no beard',
    hindi: 'सफ़ेद बालों वाले बुज़ुर्ग, बिना दाढ़ी',
    hinglish: 'safed baalon wale buzurg, bina daadhi',
    ageGroup: 'elder',
    skin: '#CB9367',
    hair: '#DCDCD7',
    hairStyle: 'side-parted',
    accessories: ['kurta'],
    clothes: '#E8D9B8',
    trim: '#A8743E',
  },
  {
    label: 'woman with a headscarf',
    hindi: 'सिर पर स्कार्फ़ वाली महिला',
    hinglish: 'sir par scarf wali mahila',
    ageGroup: 'adult',
    skin: '#E3B48C',
    hair: '#2A1A14',
    hairStyle: 'headscarf',
    accessories: [],
    clothes: '#2C5F63',
    trim: '#3F8C8A',
  },
  {
    label: 'boy with a patka',
    hindi: 'पटका बाँधे लड़का',
    hinglish: 'patka baandhe ladka',
    ageGroup: 'child',
    skin: '#D29C6E',
    hair: '#1C120D',
    hairStyle: 'patka',
    accessories: ['collar'],
    clothes: '#F3EBDD',
    trim: '#E07B39',
  },
  {
    label: 'woman with short hair',
    hindi: 'छोटे बालों वाली महिला',
    hinglish: 'chhote baalon wali mahila',
    ageGroup: 'adult',
    skin: '#C08457',
    hair: '#251712',
    hairStyle: 'cropped',
    accessories: ['earrings'],
    clothes: '#D9804A',
    trim: '#F6D9A6',
  },
  {
    label: 'baby girl with a bow',
    hindi: 'बालों में रिबन वाली नन्ही बच्ची',
    hinglish: 'baalon mein ribbon wali nanhi bachchi',
    ageGroup: 'child',
    build: 'baby',
    skin: '#E9BE98',
    hair: '#3A2418',
    hairStyle: 'baby',
    accessories: ['bow'],
    clothes: '#F4C6CF',
    trim: '#E0607E',
  },
  {
    label: 'baby boy',
    hindi: 'नन्हा बच्चा',
    hinglish: 'nanha bachcha',
    ageGroup: 'child',
    build: 'baby',
    skin: '#D6A074',
    hair: '#231713',
    hairStyle: 'baby',
    accessories: ['kajal-dot'],
    clothes: '#BFDDF0',
    trim: '#5F9CC5',
  },
  {
    // Girls and boys both start with this one, so its words fit either.
    label: 'toddler with a fringe',
    hindi: 'नन्हा चेहरा, माथे पर बाल',
    hinglish: 'nanha chehra, maathe par baal',
    ageGroup: 'child',
    build: 'toddler',
    skin: '#C68D60',
    hair: '#1F1511',
    hairStyle: 'fringe',
    accessories: ['dungarees'],
    clothes: '#F2C14E',
    trim: '#3D7EA6',
  },
  {
    label: 'teenage boy',
    hindi: 'किशोर लड़का',
    hinglish: 'kishor ladka',
    ageGroup: 'child',
    build: 'teen',
    skin: '#B97F52',
    hair: '#17100C',
    hairStyle: 'quiff',
    accessories: ['hood'],
    clothes: '#4E8C6A',
    trim: '#3B7055',
  },
  {
    label: 'bald man',
    hindi: 'बिना बालों वाला आदमी',
    hinglish: 'bina baalon wala aadmi',
    ageGroup: 'adult',
    skin: '#A66C43',
    hair: '#1E1612',
    hairStyle: 'bald',
    accessories: ['stubble', 'collar'],
    clothes: '#5B7FB5',
    trim: '#DDE7F5',
  },
  {
    label: 'woman with a dupatta over her head',
    hindi: 'सिर पर दुपट्टा लिए महिला',
    hinglish: 'sir par dupatta liye mahila',
    ageGroup: 'adult',
    skin: '#D29B6D',
    hair: '#1E1410',
    hairStyle: 'covered',
    accessories: ['bindi'],
    clothes: '#7E3F6E',
    trim: '#E56B51',
  },
  {
    label: 'man with glasses',
    hindi: 'चश्मे वाला आदमी',
    hinglish: 'chashme wala aadmi',
    ageGroup: 'adult',
    skin: '#D9A577',
    hair: '#21150F',
    hairStyle: 'side-parted',
    accessories: ['glasses', 'collar'],
    clothes: '#7A4E8A',
    trim: '#F3EAF7',
  },
  {
    label: 'grandmother with a covered head',
    hindi: 'सिर ढके बुज़ुर्ग महिला',
    hinglish: 'sir dhake buzurg mahila',
    ageGroup: 'elder',
    skin: '#A97348',
    hair: '#E2E2DD',
    hairStyle: 'covered',
    accessories: [],
    clothes: '#EFE6D2',
    trim: '#F7F1E1',
  },
];

/** Which face a number stands for: out-of-range numbers wrap round, so any saved number works. */
export function faceIndex(face: number): number {
  if (!Number.isFinite(face)) return 0;
  const count = FACES.length;
  return ((Math.trunc(face) % count) + count) % count;
}

/** Spoken name for a face, such as "Face 3: man with a moustache". Numbers start at 1. */
export function faceLabel(face: number, lang: Lang = 'English'): string {
  const index = faceIndex(face);
  const { label, hindi, hinglish } = FACES[index];
  if (lang === 'Hindi') return `चेहरा ${index + 1}: ${hindi}`;
  if (lang === 'Hinglish') return `Chehra ${index + 1}: ${hinglish}`;
  return `Face ${index + 1}: ${label}`;
}

/** Under this a person's leaf is the pale green of a new one. */
const GROWN_UP = 18;
/** From this a leaf is the deep green of an old one. */
const ELDER = 60;

/** Which leaf a person sits on. */
export function ageGroupOf(age: number): AgeGroup {
  if (age < GROWN_UP) return 'child';
  return age < ELDER ? 'adult' : 'elder';
}

/** From the youngest up: until this age, the face for a girl or woman, a boy or man, and anyone else. */
const DEFAULTS: readonly { under: number; Female: number; Male: number; other: number }[] = [
  { under: 2, Female: 16, Male: 17, other: 17 },
  { under: 5, Female: 18, Male: 18, other: 18 },
  { under: 9, Female: 1, Male: 0, other: 18 },
  { under: 13, Female: 1, Male: 0, other: 10 },
  { under: 16, Female: 11, Male: 19, other: 10 },
  { under: 20, Female: 3, Male: 19, other: 10 },
  { under: 40, Female: 3, Male: 22, other: 15 },
  { under: ELDER, Female: 5, Male: 2, other: 15 },
  { under: 75, Female: 7, Male: 12, other: 12 },
  { under: Infinity, Female: 9, Male: 6, other: 12 },
];
/** Somebody whose age is not known yet is drawn as a grown-up. */
const ADULT = 45;

/**
 * The face to start someone with until a person picks one: it fits their age and gender, so Nani is
 * never a schoolboy. Gender may be unset, and so may age.
 */
export function defaultFace(age: number | null | undefined, gender?: Gender | null): number {
  const years = typeof age === 'number' && Number.isFinite(age) && age >= 0 ? age : ADULT;
  const row = DEFAULTS.find((step) => years < step.under) ?? DEFAULTS[DEFAULTS.length - 1];
  return gender === 'Female' || gender === 'Male' ? row[gender] : row.other;
}
