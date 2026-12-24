// What a new person is called when they are added beside somebody, and what a relation says about them.
// Relations are stored as one English word (see i18n/labels) from the side of the person using the app.

import { QUICK_RELATIONS } from '../domain/memberForm';
import type { Gender, Lang } from '../domain/types';
import { relationLabel } from '../i18n/labels';

/** How a new person is related to the one they were added beside. The tree's sheet sends exactly these. */
export type RelativeLink = 'parent' | 'partner' | 'sibling' | 'child';

const LINKS: readonly string[] = ['parent', 'partner', 'sibling', 'child'];

export const isRelativeLink = (text: string | undefined): text is RelativeLink => text !== undefined && LINKS.includes(text);

/** Behind "More" under the quick relations: the rest of a big family. */
export const MORE_RELATIONS = [
  'Pardada', 'Pardadi', 'Parnana', 'Parnani',
  'Tau', 'Tai', 'Chacha', 'Chachi', 'Bua', 'Phupha', 'Mama', 'Mami', 'Mausi', 'Mausa',
  'Grandson', 'Granddaughter', 'Nephew', 'Niece', 'Cousin',
  'Father-in-law', 'Mother-in-law', 'Bhabhi', 'Jija',
];

type Pair = readonly [female: string | null, male: string | null];
type Beside = Partial<Record<RelativeLink, Pair>>;

const PARENTS: Pair = ['Mummy', 'Papa'];
const SIBLINGS: Pair = ['Sister', 'Brother'];
const CHILDREN: Pair = ['Daughter', 'Son'];
const NEPHEWS: Pair = ['Niece', 'Nephew'];
const IN_LAWS: Pair = ['Mother-in-law', 'Father-in-law'];
const GRANDCHILDREN: Pair = ['Granddaughter', 'Grandson'];
const GREAT: Beside = { parent: ['Pardadi', 'Pardada'], child: ['Bua', null] };
const GREAT_OTHER: Beside = { parent: ['Parnani', 'Parnana'], child: ['Mausi', 'Mama'] };

// Only what is certain: Papa's brother may be Chacha or Tau, so nothing is suggested for him.
const BESIDE: Record<string, Beside> = {
  self: { parent: PARENTS, partner: ['Wife', 'Husband'], sibling: SIBLINGS, child: CHILDREN },
  papa: { parent: ['Dadi', 'Dada'], partner: ['Mummy', null], sibling: ['Bua', null], child: SIBLINGS },
  mummy: { parent: ['Nani', 'Nana'], partner: [null, 'Papa'], sibling: ['Mausi', 'Mama'], child: SIBLINGS },
  dada: { ...GREAT, partner: ['Dadi', null] },
  dadi: { ...GREAT, partner: [null, 'Dada'] },
  nana: { ...GREAT_OTHER, partner: ['Nani', null] },
  nani: { ...GREAT_OTHER, partner: [null, 'Nana'] },
  pardada: { partner: ['Pardadi', null] },
  pardadi: { partner: [null, 'Pardada'] },
  brother: { parent: PARENTS, partner: ['Bhabhi', null], sibling: SIBLINGS, child: NEPHEWS },
  sister: { parent: PARENTS, partner: [null, 'Jija'], sibling: SIBLINGS, child: NEPHEWS },
  husband: { parent: IN_LAWS, child: CHILDREN },
  wife: { parent: IN_LAWS, child: CHILDREN },
  son: { sibling: CHILDREN, child: GRANDCHILDREN },
  daughter: { sibling: CHILDREN, child: GRANDCHILDREN },
  chacha: { partner: ['Chachi', null], child: ['Cousin', 'Cousin'] },
  tau: { partner: ['Tai', null], child: ['Cousin', 'Cousin'] },
  mama: { partner: ['Mami', null], child: ['Cousin', 'Cousin'] },
  bua: { partner: [null, 'Phupha'], child: ['Cousin', 'Cousin'] },
  mausi: { partner: [null, 'Mausa'], child: ['Cousin', 'Cousin'] },
};
BESIDE.father = BESIDE.papa;
BESIDE.mother = BESIDE.mummy;

const keyOf = (relation: string) => relation.trim().toLowerCase();

/**
 * The relation of somebody added as this `link` of a person whose own relation is `relation`: Papa's
 * parent who is a woman is Dadi. '' when that is not certain, and the family fills it in.
 */
export function relationBeside(relation: string, link: RelativeLink, gender: Gender | undefined): string {
  const key = keyOf(relation);
  const pair = Object.prototype.hasOwnProperty.call(BESIDE, key) ? BESIDE[key][link] : undefined;
  if (pair === undefined) return '';
  if (gender === 'Female') return pair[0] ?? '';
  return gender === 'Male' ? (pair[1] ?? '') : '';
}

const WOMEN = 'mummy dadi nani sister daughter wife mother grandmother pardadi parnani tai chachi bua mami mausi bhabhi mother-in-law granddaughter niece'.split(' ');
const MEN = 'papa dada nana brother son husband father grandfather pardada parnana tau chacha phupha mama mausa jija father-in-law grandson nephew'.split(' ');

/** The gender a relation names, so a face can fit; undefined when the word does not say. */
export function genderOfRelation(relation: string): Gender | undefined {
  const key = keyOf(relation);
  if (WOMEN.includes(key)) return 'Female';
  return MEN.includes(key) ? 'Male' : undefined;
}

const KNOWN = [...QUICK_RELATIONS, ...MORE_RELATIONS, 'Father', 'Mother', 'Grandfather', 'Grandmother'];

/** A relation typed by hand as it is stored: "दादी" is "Dadi", the same as tapping its chip. Any other word stays as typed. */
export function storedRelation(typed: string, lang: Lang): string {
  const key = keyOf(typed);
  return KNOWN.find((word) => keyOf(relationLabel(word, lang)) === key) ?? typed;
}
