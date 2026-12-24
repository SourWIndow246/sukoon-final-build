// How big each person's place in the tree is. All places are the same size, so rows line up; it is as
// big as the longest name in the family needs at the phone's text size, up to a point: past that the
// tree is made bigger with the fingers or the buttons, not by making every place enormous.

import type { Lang, Member } from '../domain/types';
import { relationLabel } from '../i18n/labels';
import type { TypeScale } from '../theme/tokens';
import { tokens } from '../theme/tokens';
import { leafHeight } from '../ui/art/LeafAvatar';
import type { TreeSize } from './banyan';
import { treeCopy } from './treeCopy';

const CELL = 104;
const LEAF = 72;
/** The name plate comes up over the lower edge of the leaf. */
const LAP = 9;
/** Air inside the plate, above and below the words together, and at each side. */
const PLATE_AIR = tokens.space[1];
const PLATE_SIDE = 5;
/** The most the places grow with the text. */
const GROWS_TO = 1.7;
const MOST_LINES = 2;
/** How much wider the places get for a name with one very long word in it. */
const WIDER = 1.25;
/** With only a name to show, it can be bigger. */
const NAME_ONLY = 1.25;

export type NodeSize = TreeSize & {
  /** Width of the leaf the face is on. */
  leaf: number;
  /** Top of the name plate. */
  plateTop: number;
  /** How far down the middle of the face is. */
  faceY: number;
  nameLines: number;
  aboutLines: number;
  /** How much larger the words may get by the phone's own setting; the places are sized for that. */
  fontLimit: number;
};

// About how wide a letter is, for a font size of 1. Hindi letters are wider, but fewer.
const letterOf = (text: string, latin: number) => (/[ऀ-ॿ]/.test(text) ? 0.62 : latin);
const NAME_LETTER = 0.54;
const ABOUT_LETTER = 0.5;
/** Vowel signs and joiners are drawn on the letter before them. */
const lettersIn = (word: string) => word.replace(/[\u0900-\u0903\u093A-\u094F\u0962\u0963\u200C\u200D]/g, '').length;

/** About how wide the longest word of a name is: a plate narrower than that would break the word. */
export function wordWidth(name: string, fontSize: number): number {
  return Math.max(0, ...name.trim().split(/\s+/).map(lettersIn)) * fontSize * letterOf(name, NAME_LETTER);
}

/** How much bigger a name can be when it is alone on its plate. */
export function nameOnly(name: string, { cellWidth, fontLimit }: Pick<NodeSize, 'cellWidth' | 'fontLimit'>, fontSize: number): number {
  return Math.min(NAME_ONLY, Math.max(1, (cellWidth - PLATE_SIDE * 2) / Math.max(1, wordWidth(name, fontSize * fontLimit))));
}

/** How many lines a text takes where `room` letters fit on one, breaking between words. */
export function linesFor(text: string, room: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.trim().split(/\s+/)) {
    const length = lettersIn(word);
    if (used > 0 && used + 1 + length > room) {
      lines++;
      used = 0;
    }
    used += (used > 0 ? 1 : 0) + length;
    while (used > room) {
      lines++;
      used -= room;
    }
  }
  return lines;
}

/** What stands under a name on its plate: "You", "Dadi", "Pardadi, In our memory". */
export function plateLine(member: Member, isYou: boolean, lang: Lang): string {
  const words = treeCopy(lang);
  const relation = isYou ? words.you : relationLabel(member.relation.trim(), lang);
  return [relation, member.passedAway ? words.inMemory : ''].filter((part) => part !== '').join(', ');
}

export function nodeSize(
  members: readonly Member[],
  selfId: string | null,
  lang: Lang,
  { t, fontScale, easyReading }: { t: TypeScale; fontScale: number; easyReading: boolean },
): NodeSize {
  const typeGrew = easyReading ? tokens.type.scale.extraLarge : 1;
  const k = Math.min(Math.max(1, fontScale) * typeGrew, GROWS_TO);
  const fontLimit = Math.max(1, k / typeGrew);
  const longest = Math.max(0, ...members.map((m) => wordWidth(m.name, t.bodyStrong.fontSize * fontLimit)));
  const cellWidth = Math.round(Math.min(Math.max(CELL * k, longest + PLATE_SIDE * 2 + 1), CELL * k * WIDER));
  const leaf = Math.round(LEAF * k);

  const room = (fontSize: number, letter: number) => Math.floor((cellWidth - PLATE_SIDE * 2) / (fontSize * fontLimit * letter));
  const most = (texts: string[], fontSize: number, letter: number) =>
    Math.min(MOST_LINES, Math.max(1, ...texts.map((text) => linesFor(text, room(fontSize, letterOf(text, letter))))));
  const nameLines = most(members.map((m) => m.name), t.bodyStrong.fontSize, NAME_LETTER);
  const aboutLines = most(members.map((m) => plateLine(m, m.id === selfId, lang)), t.caption.fontSize, ABOUT_LETTER);

  // Hindi, and big text, leave the line height to the font, which is a little taller.
  const airy = lang === 'Hindi' || fontScale > 1 ? 1.12 : 1;
  const words = (nameLines * t.bodyStrong.lineHeight + aboutLines * t.caption.lineHeight) * fontLimit * airy;
  const plateTop = Math.round(leafHeight(leaf) - LAP * k);
  const cellHeight = plateTop + Math.ceil(words) + PLATE_AIR;
  const faceY = Math.round(leafHeight(leaf) * 0.56);
  return {
    cellWidth,
    cellHeight,
    coupleGap: Math.round(12 * k),
    gapX: Math.round(18 * k),
    gapY: Math.round(42 * k),
    faceAt: faceY / cellHeight,
    leaf,
    plateTop,
    faceY,
    nameLines,
    aboutLines,
    fontLimit,
  };
}
