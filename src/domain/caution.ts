// Words that are not a clear emergency (urgent.ts turns those red at once) but that a doctor should
// look at, so the practice check-in never ends green on them, however calm the taps are. This is a
// safety net, not a diagnosis: when in doubt it says yes, which costs a yellow instead of a green.

import { saysColdBody, saysFever, type Person } from './signs/emergencies';
import { withoutNeverBefore } from './signs/history';
import { normaliseForMatching } from './signs/normalise';
import { worriesIn } from './signs/worries';
import { hasUrgentWords } from './urgent';

const NAHI = String.raw`n(?:a|aa)?h?(?:i+|ee)n?`;
const NAHI_HI = 'नही[ँं]?';
const PAIN = '(?:pain|ache|aching|hurt|cramp)';

/** One clause is read at a time. "but" and "lekin" start a new one. */
const CLAUSE_END = /[.!?,;।\n]+|\b(?:but|lekin|magar)\b|लेकिन|मगर/;

const SIGNS: RegExp[] = [
  // Chest
  new RegExp(`\\bchest\\b.*\\b(?:${PAIN}|tight|pressure|heav|discomfort|burn)`),
  new RegExp(`\\b(?:${PAIN}|tightness|pressure|heaviness)\\w* (?:in|on|across) (?:\\w+ )?chest\\b`),
  /\b(?:seen[ae]|chh?a+ti)\b.*\b(?:dard|bhari|jakdan|dabav|jalan)/,
  /(?:सीन[ेा]|छाती).*(?:दर्द|भारी|जकड़|दबाव|जलन)/,
  // Sight
  /\bloss of (?:vision|sight)|\blost (?:\w+ )?(?:vision|sight)|\b(?:can't|cant|cannot|can not) see\b/,
  new RegExp(String.raw`\bdikh(?:na|ai|ayi)? (?:band|${NAHI})`),
  new RegExp(`दिख(?:ना|ाई)? (?:बंद|बन्द|${NAHI_HI})`),
  // Stiff neck
  /\bstiff neck|\bneck (?:is |feels )?stiff|\bgardan\b.*\bak[ad]d?|गर्दन.*अकड़/,
  // Pregnancy
  /pregnan|\bgarbhvati|गर्भवती|प्रेग्न/,
];

/** Belly pain counts with vomiting, fever, blood, a bad pain, or a pain low on the right. */
const BELLY = new RegExp(
  `\\b(?:stomach|tummy|belly|abdom\\w*)\\b.*${PAIN}|${PAIN}\\w* (?:in|of) (?:\\w+ )?(?:stomach|tummy|belly|abdom)|\\bpet\\b.*\\bdard|पेट.*दर्द`,
);
const WITH_BELLY =
  /vomit|throwing up|fever|severe|unbearable|very bad|terrible|\b(?:lower )?right\b|\bult[iy]|bukh?aa?r|\bbahut\b|\btez\b|\bda[ah]+i?n[ei]?\b|उल्टी|बुखार|बहुत|तेज|दाए|दाई|दाहिन/;

const FEVER = /\bfever|\bhigh temperature|\bbukh?aa?r|\b(?:badan|shar[ie]e?r|body) (?:is )?(?:garam|hot)\b|बुखार|(?:बदन|शरीर) गरम/;

/** A denial just before the sign: "no chest pain", "without any", "not confused". */
const DENIED_BEFORE = /\b(?:no|not|without|never|denies|isn't|isnt)(?: (?:any|a|more|been|having))?\s*$/;
/** A denial just after it in Hindi or Hinglish. "nahi ja raha" (will not go away) is not one. */
const DENIED_AFTER = new RegExp(
  String.raw`^\S*(?:\s+\S+){0,1}?\s+(?:${NAHI}(?!\S)(?!\s+(?:ja|ruk|kam|band|th?ee?k|thik))|${NAHI_HI}(?!\S)(?!\s+(?:जा|रुक|कम|बंद|बन्द|ठीक)))`,
);

function clausesOf(text: string): string[] {
  return normaliseForMatching(text.replace(/\n/g, '. ')).split(CLAUSE_END);
}

function saysIt(sign: RegExp, clause: string): boolean {
  const found = sign.exec(clause);
  if (found === null) return false;
  const before = clause.slice(0, found.index);
  const after = clause.slice(found.index + found[0].length);
  return !DENIED_BEFORE.test(before) && !DENIED_AFTER.test(after);
}

/** True when the text names something a doctor should look at, and does not deny it. */
export function needsCaution(text: string, person: Person = {}): boolean {
  if (worriesIn(text, person)) return true;
  // "Never had a fit before" may be how a first one is reported, so it is never green.
  const firstTime = withoutNeverBefore(text, false);
  if (firstTime !== undefined && (worriesIn(firstTime, person) || hasUrgentWords(firstTime, person))) return true;
  const clauses = clausesOf(text);
  if (clauses.some((clause) => SIGNS.some((sign) => saysIt(sign, clause)))) return true;
  return clauses.some((clause) => saysIt(BELLY, clause)) && clauses.some((clause) => saysIt(WITH_BELLY, clause));
}

/** True when the text says there is a fever or a body hot to touch, in any of the three languages, and does not deny it. */
export function hasFeverWords(text: string): boolean {
  return clausesOf(text).some((clause) => saysIt(FEVER, clause)) || saysFever(text);
}

/** True when the text says the body is cold to touch: in a young baby as worrying as a fever. */
export function hasColdBodyWords(text: string): boolean {
  return saysColdBody(text);
}
