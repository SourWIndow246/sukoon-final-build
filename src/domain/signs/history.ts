// Tells what a text dates in the past from what is happening now. "Heart attack 2 years ago" is
// history; "history of asthma and short of breath" is an old illness with a sign of today, and
// "never had a fit before" is how people report a first fit. pastSpans() works on normalised text.

import { normaliseForMatching } from './normalise';

/** Where one statement ends and the next begins, besides the marks that end a clause. */
const NEXT_STATEMENT = /[.!?,;:।\n]|\b(?:and|with|then|but|because|aur|phir|fir|lekin|magar)\b|और|फिर|लेकिन|मगर/;
/** A Hindi or Hinglish verb that closes its statement: "dard hai | 2 saal pehle attack aaya tha". */
const CLOSING_VERB = /\b(?:hai|hain|tha|thi)\b|(?:है|हैं|था|थी|थे)(?![\u0900-\u097F])/;
/** Words that open a statement about now. */
const NOW = /\b(?:now|today|since|suddenly|again|still|ab|aaj|abhi|achanak|dobara)\b|(?:अब|आज|अभी|अचानक|दोबारा)(?![\u0900-\u097F])/;
/** The verb an old event starts at: "she can't speak, | had a stroke 3 years ago", with or without the comma. */
const HAD = /\b(?:had|got|was|were|suffered|underwent)\b/g;
const HAPPENING = /\b(?:is|are|am) (?:having|getting|not)\b/;

const TOKENS = new RegExp(`(${NEXT_STATEMENT.source})|(${CLOSING_VERB.source})|(${NOW.source})`, 'g');

const YEARS = String.raw`(?:years?|yrs?|saal|sal)`;
const SHORTER = String.raw`(?:months?|weeks?|mahine|mahina|hafte|hafta)`;
/** "5 years ago", "last year", "in childhood". Not "2 saal pehle se", "since childhood": those go on. */
const marks = (unit: string, last: string) =>
  new RegExp(
    String.raw`\b${unit} (?:ago|back|pehle|pahle|pehla)\b(?! se\b)|\blast ${last}\b|\bpichh?le ${last}\b(?! se\b)|\bhistory\b` +
      String.raw`|\bchildhood\b(?! friend)|\bbachpan\b(?! se\b)|\bas an? (?:child|kid|baby)\b|\bwhen (?:i|he|she) was (?:a )?(?:child|kid|small|young|little)\b` +
      '|(?:साल|वर्ष) पहले(?! से)|पिछले साल(?! से)|बचपन(?! से)',
    'g',
  );
const YEARS_AGO = marks(YEARS, '(?:year|saal|sal)');
const LONG_AGO = marks(`(?:${YEARS}|${SHORTER})`, '(?:year|month|week|saal|sal|mahine|hafte)');
/** "since childhood", "like last year", "jaise bachpan mein": not a date for what stands beside it. */
const NOT_A_DATE = /\b(?:since|from|like|same as|jaise|jaisa|jaisi)(?: (?:his|her|my|the|in))?\s*$|जैस[ाेी]\s*$/;

export type Span = { from: number; to: number };

/** The statements of a text, as spans. A word of now starts a new one. */
function statements(text: string): Span[] {
  const spans: Span[] = [];
  let from = 0;
  for (const match of text.matchAll(TOKENS)) {
    // A closing verb belongs to the statement it ends; the other words belong to the next one.
    const cut = match[2] === undefined ? match.index : match.index + match[0].length;
    if (cut > from) spans.push({ from, to: cut });
    from = cut;
  }
  return [...spans, { from, to: text.length }];
}

/** The parts of the text that speak of the past. `long`: months and weeks ago count too, not only years. */
export function pastSpans(text: string, long = false): Span[] {
  const date = long ? LONG_AGO : YEARS_AGO;
  return statements(text).flatMap(({ from, to }) => {
    const statement = text.slice(from, to);
    if (NOW.test(statement) || HAPPENING.test(statement)) return [];
    const found = [...statement.matchAll(date)].find((match) => !NOT_A_DATE.test(statement.slice(0, match.index)));
    if (found === undefined) return [];
    // "chest pain history of asthma": only what follows "history" is dated by it.
    if (found[0] === 'history') return [{ from: from + found.index, to }];
    const verb = [...statement.slice(0, found.index).matchAll(HAD)].pop();
    return [{ from: from + (verb?.index ?? 0), to }];
  });
}

// ---- The first time ---------------------------------------------------------------------------------

const NO_WORD = /\b(?:never|no|not|kabhi|nahi|nahin|nhi|nai|nahee)\b|कभी|नही[ँं]?/g;
const SHORT_NOT = /\b(has|have|had|did|does|do|is|was)n'?t\b/g; // hasn't, didnt
const HAS_NO = /\b(?:never|no|not|kabhi)\b|\b(?:has|have|had|did|does|do|is|was)n'?t\b|कभी/;
/** "like this before", "until today", "aisa pehle kabhi": said of something that has now happened. */
const LIKE_THIS = /\blike this\b|\b(?:until|till|before) (?:today|now)\b|\b(?:aisa|aisi|aise)\b.*\b(?:pehle|pahle|kabhi)\b|\b(?:pehle|pahle|kabhi)\b.*\b(?:aisa|aisi|aise)\b|(?:ऐस[ाीे]).*(?:पहले|कभी)|(?:पहले|कभी).*(?:ऐस[ाीे])/;
const BEFORE = /\b(?:before|earlier|previously|pehle|pahle)\b|पहले/;
/** "had one now", "first one today", "aaj ho gaya". */
const HAPPENED = /\b(?:had|got|having) (?:one|it)\b|\bfirst (?:one|time|fit|seizure|attack)\b|\bone (?:just )?now\b|\bpehli baar\b|\b(?:aaj|ab|abhi) (?:achanak |hi |subah )?(?:ho ga|ho rah|aa ga|aay|pad|hua|hui)|पहली बार|(?:आज|अब|अभी) (?:अचानक |ही |सुबह )?(?:हो ग|हो रह|आ ग|आया|पड़|हुआ|हुई)/;

/**
 * "He never had a seizure before, had one now" with the "never" taken out, or undefined when the text
 * says no such thing. `sure`: the text must say that it has happened; otherwise "never before" is enough.
 */
export function withoutNeverBefore(message: string, sure: boolean): string | undefined {
  const text = normaliseForMatching(message.replace(/\n/g, '. '));
  const happened = !sure || HAPPENED.test(text);
  let changed = false;
  const plain = text.replace(/[^.!?,;।\n]+/g, (clause) => {
    if (!HAS_NO.test(clause) || /\blike before\b/.test(clause)) return clause;
    if (!LIKE_THIS.test(clause) && !(BEFORE.test(clause) && happened)) return clause;
    changed = true;
    return clause.replace(SHORT_NOT, '$1').replace(NO_WORD, ' ').replace(/ {2,}/g, ' ');
  });
  return changed ? plain : undefined;
}
