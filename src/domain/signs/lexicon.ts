// Finds health words in what a person typed, however they spell them, and says whether they are denied.
//
// Why not one long regular expression: a sign is "a body part and a change, close together", in any
// order, in three languages. Here each idea is a short word list (see words.ts), the text is split
// into words once, and the rules (emergencies.ts, worries.ts) ask which ideas stand near each other.
// Every word is looked up in a table, so the time grows with the length of the text and never more.
//
// How a word list is written:
//   'swollen, soojan|sujan, सूज*'   a comma ends a phrase, "|" gives choices for one word
//   'sooj*'                          any word that begins this way
//   'skin ~ off'                     up to four other words may stand at "~"
//   'skin ~ off|came_off'            "_" joins the words of one choice
//   '#'                              a number, in digits or as a word
//   'tired of living $'              "$" is where the clause ends
//   'small +boy|girl'                "+" words must follow but are not covered: only for phrases to ignore
// Spelling is folded on both sides, so "khoon" also finds "khun", and "साँस" also finds "सांस".

import { pastSpans } from './history';
import { withPlainFigures } from './normalise';

// ---- Spelling -----------------------------------------------------------------------------------

/** Small words with many spellings, each brought to the first one of its row. */
const SAME_WORD = [
  'nahi nahin nahii nhi nhin nai nahee ni nehi nahn nahi',
  'hai h hain hae hy',
  'me mein main mai mei men mae m',
  'rah raha rahi rahe rha rhi rhe rahin rhin rahen rhen',
  'ga gaya gayi gaye gai gya gyi gye gaii gayin gayaa',
  'hua hui hue huye huyi huwa hooa',
  'kar kr',
  'bahut bohot bahot bohut bhot bht bhut buhat bahout boht bohat',
  'jyada zyada jada zada jyda zyda jiyada',
  'aur nd',
  'not isnt arent wasnt werent doesnt dont didnt hasnt havent hadnt aint wont wouldnt',
  'नहीं नही नहि',
  'गया गई गए गयी गये गईं गयीं',
  'रहा रही रहे रहीं',
  'हुआ हुई हुए हुये हुयी हुईं',
  'है हैं हे',
  'और ओर',
].map((row) => row.split(' '));

/** Spelling differences that do not change a Hinglish or Hindi word. English is folded the same way. */
function sound(word: string): string {
  if (word === 'feet') return 'foot'; // or it would be read as "fit"
  if (word === 'off' || word === 'baad' || word === 'kaam') return word; // or they would be read as "of", "bad" and "kam" (less)
  return word
    .replace(/'/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/c+h+(?:c*h+)*/g, 'ch')
    .replace(/iy(?=[aeiou])/g, 'i')
    // Hindi: no nasal marks, nukta or half-letter sign; long and short i and u the same
    .replace(/[\u0901\u0902\u093C\u094D]/g, '')
    .replace(/ी/g, 'ि')
    .replace(/ू/g, 'ु')
    .replace(/ई/g, 'इ')
    .replace(/ऊ/g, 'उ')
    .replace(/(\D)\1+/g, '$1');
}

const CANONICAL = new Map(SAME_WORD.flatMap((row) => row.map((word) => [sound(word), sound(row[0])] as const)));

function fold(word: string): string {
  const folded = sound(word);
  return CANONICAL.get(folded) ?? folded;
}

const foldAll = (words: string) => new Set(words.split(' ').map(fold));

/** Two-word forms of one idea, joined before the text is split, so "can not" is "cant". */
const JOINED: readonly [RegExp, string][] = [
  [/\b(?:can ?not|could not|couldn't|couldnt|unable to|not able to|isn't able to|isnt able to|can't|incapable of)(?![a-z])/g, 'cant'],
  [/\b(is|was|are|were|do|does|did|has|have|had|will|would|wo) ?n[o']t(?![a-z])/g, '$1nt'],
  [/\bwill ?nt\b/g, 'wont'],
  [/\bho(g(?:a?ya|a?yi|a?ye|ai))\b/g, 'ho $1'],
];

// ---- The text, as words --------------------------------------------------------------------------

type Word = {
  text: string;
  /** Where the word stands. A comma counts as three words and a full stop as many, for "near". */
  at: number;
  /** Words of one clause have the same number: a phrase or a denial never crosses it. */
  clause: number;
  /** Said about the past: "5 years ago", "history of". */
  past: boolean;
};

const TOKEN = /\d+(?:st|nd|rd|th)(?![a-z])|\d+(?:\.\d+)?|[a-z\u00C0-\u024F']+|[\u0900-\u0963\u0970-\u097F]+|[.!?।\n]|[,;:]| [-\u2013\u2014] /g;
const SENTENCE_END = /^[.!?।\n]$/;
const CLAUSE_WORDS = foldAll('but lekin magar though however लेकिन मगर');
const COMMA_GAP = 3;
const SENTENCE_GAP = 100;

function wordsOf(text: string): Word[] {
  let plain = withPlainFigures(text.replace(/\n/g, '. '));
  for (const [form, joined] of JOINED) plain = plain.replace(form, joined);
  const past = pastSpans(plain);

  const words: Word[] = [];
  let at = 0;
  let clause = 0;
  for (const { 0: token, index } of plain.matchAll(TOKEN)) {
    if (/[a-z0-9\u00C0-\u024F\u0900-\u0963\u0970-\u097F]/.test(token)) {
      const word = fold(token);
      if (CLAUSE_WORDS.has(word)) {
        at += COMMA_GAP;
        clause += 1;
      }
      words.push({ text: word, at, clause, past: past.some(({ from, to }) => index >= from && index < to) });
      at += 1;
    } else {
      at += SENTENCE_END.test(token) ? SENTENCE_GAP : COMMA_GAP;
      clause += 1;
    }
  }
  return words;
}

// ---- Phrases -------------------------------------------------------------------------------------

const NUMBER_WORDS = foldAll(
  'one two three four five six seven eight nine ten twelve fifteen twenty half ek do teen char paanch panch chhe chhah saat aath nau das barah pandrah bees dedh adha ' +
    'एक दो तीन चार पांच छह छः सात आठ नौ दस बारह पंद्रह बीस डेढ़ आधा',
);
const isNumber = (word: string) => /^\d/.test(word) || NUMBER_WORDS.has(word);

/** Words that turn a phrase into "does not": such a phrase is a sign itself ("not breathing"). */
const NEGATIVE = foldAll('no not nahi cant wont isnt arent wasnt doesnt dont didnt hasnt havent never without stopped नहीं न band बंद');

type Part =
  | { kind: 'gap' }
  | { kind: 'end' }
  | { kind: 'word'; exact: ReadonlySet<string>; starts: readonly string[]; number: boolean; uncovered: boolean };
type Phrase<Name> = { name: Name; parts: Part[]; negative: boolean };

/** One written phrase, or several when a choice has more than one word ("off|came_off"). */
function partsOf(written: string): Part[][] {
  let variants: Part[][] = [[]];
  for (const slot of written.split(/\s+/)) {
    const choices = slot.split('|');
    const single = choices.filter((choice) => !choice.includes('_')).join('|');
    const endings = choices.filter((choice) => choice.includes('_')).map((choice) => choice.split('_').map(partOf));
    if (single !== '') endings.push([partOf(single)]);
    variants = variants.flatMap((variant) => endings.map((ending) => [...variant, ...ending]));
  }
  return variants;
}

/** The same choices stand in many phrases ("saans|sans|saas"), so each is prepared once. */
const prepared = new Map<string, Part>();

function partOf(source: string): Part {
  let part = prepared.get(source);
  if (part === undefined) prepared.set(source, (part = preparedPart(source)));
  return part;
}

function preparedPart(source: string): Part {
  if (source === '~') return { kind: 'gap' };
  if (source === '$') return { kind: 'end' };
  const uncovered = source.startsWith('+');
  const choices = (uncovered ? source.slice(1) : source).split('|');
  return {
    kind: 'word',
    uncovered,
    exact: new Set(choices.filter((c) => c !== '#' && !c.endsWith('*')).map(fold)),
    starts: choices.filter((c) => c.endsWith('*')).map((c) => sound(c.slice(0, -1))),
    number: choices.includes('#'),
  };
}

const fits = (part: Part, word: string) =>
  part.kind === 'word' && (part.exact.has(word) || part.starts.some((start) => word.startsWith(start)) || (part.number && isNumber(word)));

/** The phrase ends in a "+" word, which it needs but does not cover. */
const uncovers = ({ parts }: { parts: readonly Part[] }) => {
  const last = parts[parts.length - 1];
  return last.kind === 'word' && last.uncovered;
};

/** How many other words "~" may stand for. */
const GAP = 4;

/** A gap never reaches over these: "breathing is fine, no problem" is not a breathing problem. */
const ENDS_GAP = foldAll('no not never without nahi fine ok okay normal na नहीं न ठीक');

/** Where the parts from `p` on end when they start at word `i`, or -1. Every word is in clause `clause`. */
function endOf(phrase: { parts: readonly Part[]; negative: boolean }, words: readonly Word[], i: number, clause: number, p = 0): number {
  if (p === phrase.parts.length) return i;
  const part = phrase.parts[p];
  if (part.kind === 'end') return words[i]?.clause === clause ? -1 : endOf(phrase, words, i, clause, p + 1);
  if (part.kind === 'gap') {
    for (let skipped = 0; skipped <= GAP; skipped += 1) {
      const end = endOf(phrase, words, i + skipped, clause, p + 1);
      if (end !== -1) return end;
      if (!phrase.negative && ENDS_GAP.has(words[i + skipped]?.text)) return -1;
    }
    return -1;
  }
  const word = words[i];
  if (word === undefined || word.clause !== clause || !fits(part, word.text)) return -1;
  return endOf(phrase, words, i + 1, clause, p + 1);
}

// ---- Denials -------------------------------------------------------------------------------------

const NO_BEFORE = foldAll('no not nobody without never isnt wasnt arent werent didnt doesnt dont hasnt havent hadnt nor neither deny denies denied na bina न ना बिना');
/** Words that may stand between a no and what it denies: "no sign of any swelling". */
const BETWEEN_NO = foldAll(
  'any a an the more been being having have had has get got getting feel feeling felt see seen sign signs of symptom symptoms such kind other very much too that really even ' +
    'his her my their your in on is was there experienced noticed become swallow drink eat take koi kuch bhi aisi aisa khas कोई कुछ भी ऐसी ऐसा',
);
/** "no fainting or fits": the no reaches over an "or". */
const OR_WORDS = foldAll('or nor ya या');
/** Words that may stand between a sign and the "nahi" that denies it: "dard bilkul nahi hai". */
const BETWEEN_NAHI = foldAll(
  'hai ho hua bhi to toh koi kuch ki ka ke me dikkat pareshani takleef problem jaisa jaisi vagera wagera vagairah bilkul abhi ab tha thi si sa ne ' +
    'है हो हुआ भी तो कोई कुछ की का के में दिक्कत परेशानी तकलीफ जैसा जैसी वगैरह बिल्कुल अभी अब था थी सी सा ने',
);
const NAHI = foldAll('nahi नहीं absent');
/** What follows a real denial. Anything else goes on to another verb: "khoon nahi ruk raha". */
const AFTER_NAHI = foldAll(
  'hai hua ho aa aaya aayi aaye aata aati aate aa lag laga lagi lagta lagti lage pad pada padi pade padta padti tha thi the nikal nikla nikli rah ga dikh dikhta aur and lekin par but bas hota hoti kaata kata kati kaati ' +
    'है हुआ हो आ आया आई आए आता आती लग लगा लगी लगता लगती पड़ा पड़ी पड़े पड़ था थी थे निकल निकला रहा गया दिख दिखता और पर बस होता होती काटा काटी',
);
/** "breathing is fine", "chest is totally ok", "bol theek rahi hai": the thing named is all right. */
const FINE = foldAll('fine ok okay normal clear good theek thik ठीक साफ सामान्य');
const BETWEEN_FINE = foldAll('is are was were totally completely all perfectly quite absolutely bilkul ekdum ekdam bhi to hai both बिल्कुल एकदम भी तो है');
/** "theek se nahi", "ठीक नहीं": not all right after all. */
const NOT_FINE = foldAll('se nahi not nay ho hone से नहीं हो');
const BEFORE_REACH = 6;
const AFTER_REACH = 4;

function deniedBefore(words: readonly Word[], start: number): boolean {
  let afterOr = false;
  for (let i = start - 1; i >= 0 && i >= start - BEFORE_REACH && words[i].clause === words[start].clause; i -= 1) {
    const { text } = words[i];
    if (NO_BEFORE.has(text)) return true;
    if (OR_WORDS.has(text)) afterOr = true;
    else if (!afterOr && !BETWEEN_NO.has(text)) return false;
  }
  return false;
}

function saidToBeFine(words: readonly Word[], end: number): boolean {
  const { clause } = words[end - 1];
  for (let i = end; i < words.length && i < end + AFTER_REACH && words[i].clause === clause; i += 1) {
    if (FINE.has(words[i].text)) return words[i + 1]?.clause !== clause || !NOT_FINE.has(words[i + 1].text);
    if (!BETWEEN_FINE.has(words[i].text)) return false;
  }
  return false;
}

function deniedAfter(words: readonly Word[], end: number): boolean {
  const { clause } = words[end - 1];
  for (let i = end; i < words.length && i < end + AFTER_REACH && words[i].clause === clause; i += 1) {
    if (NAHI.has(words[i].text)) {
      const next = words[i + 1];
      return next === undefined || next.clause !== clause || AFTER_NAHI.has(next.text);
    }
    if (!BETWEEN_NAHI.has(words[i].text)) return false;
  }
  return false;
}

// ---- Reading a text ------------------------------------------------------------------------------

function addTo<Item>(map: Map<string, Item[]>, key: string, item: Item): void {
  const items = map.get(key);
  if (items === undefined) map.set(key, [item]);
  else items.push(item);
}

type Found = { from: number; to: number; says: boolean };

/** What one text says, asked by the names of the word lists. */
export type Reading<Name extends string> = {
  /** The text says one of these, and does not deny it. */
  has(...names: Name[]): boolean;
  /** It says both, close together, in either order. A comma counts as three words. */
  near(one: Name | readonly Name[], other: Name | readonly Name[], within?: number): boolean;
  /** How many of these it says. */
  count(...names: Name[]): number;
  /** One of these words is there, denied, long ago or not. */
  mentions(...names: Name[]): boolean;
  /** Some `one` it says stands close to `other`, and no `rival` stands closer to that `other`. */
  nearest(one: Name, other: Name, rival: Name, within?: number): boolean;
};

/** How close "near" is, in words. */
const NEAR = 6;
const DENIAL_SLACK = 2;

/**
 * Word lists by name, ready to read texts with. Words in the list called `ignore` hide what they
 * cover from every other list: "blood test" is not blood.
 */
export function createLexicon<Name extends string>(lists: Record<Name, string>, ignore: string) {
  const byWord = new Map<string, Phrase<Name | ''>[]>();
  const byStart = new Map<string, Phrase<Name | ''>[]>();
  const byNumber: Phrase<Name | ''>[] = [];

  const add = (name: Name | '', source: string) => {
    const phrases = source.split(',').map((text) => text.trim()).filter((text) => text !== '');
    for (const parts of phrases.flatMap(partsOf)) {
      const negative = parts.some((part) => part.kind === 'word' && [...part.exact].some((word) => NEGATIVE.has(word)));
      const phrase = { name, parts, negative };
      const [first] = parts;
      if (first.kind !== 'word') throw new Error(`lexicon: a phrase of "${name}" does not start with a word`);
      for (const word of first.exact) addTo(byWord, word, phrase);
      for (const start of first.starts) addTo(byStart, start, phrase);
      if (first.number) byNumber.push(phrase);
    }
  };
  add('', ignore);
  for (const name of Object.keys(lists) as Name[]) add(name, lists[name]);

  const phrasesFrom = (word: string): Phrase<Name | ''>[] => {
    const found = [...(byWord.get(word) ?? [])];
    for (let length = 1; length <= word.length && length <= 16; length += 1) {
      found.push(...(byStart.get(word.slice(0, length)) ?? []));
    }
    if (isNumber(word)) found.push(...byNumber);
    return found;
  };

  return function read(text: string): Reading<Name> {
    const words = wordsOf(text);
    const found = new Map<Name, Found[]>();
    const hidden = new Set<number>();

    // Only phrases whose every word is somewhere in the text are looked for, place by place.
    const vocabulary = [...new Set(words.map((word) => word.text))];
    const possible = new Map(
      vocabulary.map((first) => [
        first,
        phrasesFrom(first).filter(({ parts }) => parts.every((part) => part.kind !== 'word' || vocabulary.some((word) => fits(part, word)))),
      ]),
    );
    const starts = words.map((word) => possible.get(word.text) ?? []);
    starts.forEach((phrases, index) => {
      for (const phrase of phrases) {
        if (phrase.name !== '') continue;
        const end = endOf(phrase, words, index, words[index].clause) - (uncovers(phrase) ? 1 : 0);
        for (let i = index; i < end; i += 1) hidden.add(i);
      }
    });
    starts.forEach((phrases, index) => {
      if (hidden.has(index)) return;
      for (const phrase of phrases) {
        if (phrase.name === '') continue;
        const end = endOf(phrase, words, index, words[index].clause);
        if (end === -1 || hidden.has(end - 1)) continue;
        const denied = !phrase.negative && (deniedBefore(words, index) || deniedAfter(words, end) || saidToBeFine(words, end));
        const list = found.get(phrase.name) ?? [];
        list.push({ from: words[index].at, to: words[end - 1].at, says: !denied && !words[index].past });
        found.set(phrase.name, list);
      }
    });

    const all = (names: Name | readonly Name[]) =>
      (typeof names === 'string' ? [names] : names).flatMap((name) => found.get(name) ?? []);
    const has = (...names: Name[]) => names.some((name) => found.get(name)?.some((hit) => hit.says) === true);

    const distance = (a: Found, b: Found) => Math.max(0, a.from - b.to, b.from - a.to);

    return {
      has,
      mentions: (...names) => names.some((name) => found.has(name)),
      nearest(one, other, rival, within = NEAR) {
        const said = all(one).filter((hit) => hit.says);
        const rivals = all(rival);
        const closest = (hits: Found[], to: Found) => hits.reduce((least, hit) => Math.min(least, distance(hit, to)), Infinity);
        return all(other).some((hit) => {
          const reach = hit.says ? closest(said, hit) : Infinity;
          return reach <= within && reach <= closest(rivals, hit);
        });
      },
      count: (...names) => names.filter((name) => has(name)).length,
      near(one, other, within = NEAR) {
        // Both lists are in text order, so the closest partner of each is found in one walk.
        const partners = all(other).sort((a, b) => a.from - b.from);
        let next = 0;
        for (const hit of all(one).sort((a, b) => a.from - b.from)) {
          while (next < partners.length && partners[next].from < hit.from) next += 1;
          if (!hit.says) continue;
          const around = partners.slice(Math.max(0, next - 3), next + 3);
          const closest = (says: boolean) =>
            Math.min(...around.filter((p) => p.says === says).map((p) => distance(p, hit)));
          // A denied partner that is as close, or nearly, decides: in "leg mein dard hai seene mein
          // koi dard nahi" the pain that goes with the chest is the denied one.
          const said = closest(true);
          if (said <= within && said + DENIAL_SLACK < closest(false)) return true;
        }
        return false;
      },
    };
  };
}
