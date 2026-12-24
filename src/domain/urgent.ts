// Emergency-wording backstop. It is a safety net for the practice chat and check-ins,
// not a clinical decision engine and not the complete safety screen. It deliberately
// catches only clear danger; generic chest pain or a named disease needs a person
// (or a model) to judge the context.
// Ported from sukoon-android (src/policy.mjs). What is new: the text is normalised first (see
// normaliseForMatching), the fragments accept the way people type on a phone (no apostrophe,
// "nhi" for "nahi", either nasal mark or none, extra spaces), and more clear dangers are caught
// in English, Hinglish and Hindi: collapse, seizure, self-harm, poison, snake bite, choking and
// blue lips (final review C3).
//
// Marks that change a word (nasal marks, nukta) are written as escapes, so no editor can swap one
// spelling for another.

import { emergenciesIn, saysSelfHarm, type Person } from './signs/emergencies';
import { normaliseForMatching } from './signs/normalise';

export { normaliseForMatching };
export type { Person };

// Building blocks for the patterns, as regular-expression source.
/** "nahi" as people type it: nahi, nahin, nhi, nai, ni, nahee. */
const NAHI = String.raw`n(?:a|aa)?h?(?:i+|ee)n?`;
/** "saans" (breath) as people type it: saans, sans, saas, saanse. */
const SAANS = String.raw`\bsa+n?s(?:e|ein)?`;
/** "khoon" (blood): khoon, khun, ख\u093Cून typed in Roman letters. */
const KHOON = String.raw`\bkh?(?:oo|u)n\b`;
/** नही\u0902, with either nasal mark or none. */
const NAHIN_HI = 'नही[\u0901\u0902]?';
/** सा\u0901स, with either nasal mark or none. */
const SAANS_HI = 'सा[\u0901\u0902]?स';
/** ब\u0902द (stopped), spelled with the nasal mark or with न्. */
const BAND_HI = '(?:ब\u0902द|बन्द)';
/** Pregnant: pregnant, pregnancy, garbhvati, गर्भवती, प्रेग्नेंट. */
const PREGNANT = '(?:pregnan|garbh|गर्भ|प्रेग्न)';
/** Bleeding or blood: bleed, khoon, ख़ून, ब्लीडिंग, रक्तस्राव. */
const BLEEDING = `(?:bleed|${KHOON}|ख़?ून|ब्लीडिंग|रक्तस्राव)`;
/** Not a Devanagari letter or mark, or the start: where a Hindi word begins. */
const HINDI_START = '(?:^|[^\u0900-\u097F])';

/** Self-harm wording. It is urgent, and `hasSelfHarmWords` reads it on its own. */
const SELF_HARM_FRAGMENTS: RegExp[] = [
  /suicid/,
  /self.harm/,
  /\bwants? to die\b/,
  /\bwanna die\b/,
  /\bkill (?:my|him|her|them)sel(?:f|ves)\b/,
  /\bend (?:my|his|her|their) (?:own )?life\b/,
  /\btake (?:my|his|her|their) own life\b/,
  /\b(?:do not|don't|dont|does not|doesn't|doesnt) want to live\b/,
  // Hinglish: khudkushi, aatmahatya, "marna chahta / chahti hoon", "jeena nahi chahta"
  /\bkhud ?kh?ush?i\b/,
  /\ba+tm?a ?hatya\b/,
  /\bmar(?:na|ne) chah(?:ta|ti|te|tha|thi|the)\b/,
  /\bmar ja+na chah/,
  new RegExp(String.raw`\bj(?:ee|i|ii)na ${NAHI} chah`),
  // Hindi: आत्महत्या, ख\u093Cुदकुशी, "मरना चाहता / चाहती हू\u0901", "जीना नही\u0902 चाहता"
  /आत्महत्या/,
  /ख\u093C?ुदकुशी/,
  /मर(?:ना|ने) चाह/,
  /मर जाना चाह/,
  new RegExp(`जीना ${NAHIN_HI} चाह`),
  // Other wording (10 Nov 2026 test): "end it all", "jeene ka mann nahi", "mujhe mar jana hai"
  /\bend it all\b/,
  new RegExp(String.raw`\bj(?:ee|i|ii)ne ka (?:mann?|dil) ${NAHI}\b`),
  /\bmar ja+na hai\b/,
  new RegExp(`जीने का (?:मन|दिल) ${NAHIN_HI}`),
  /मर जाना है/,
];

// Building blocks for the dangers added after the 10 Nov 2026 test.
/** "a lot": bahut, bohot, bahot, with an optional "zyada" / "saari". */
const BAHUT = String.raw`\b(?:bahut|bohot|bahot)(?: (?:zyada|jyada|saar[ai]|sar[ai]))?`;
/** "drank / ate / swallowed it" (Hinglish): pi liya, pee li, kha liya, nigal gaya. */
const PI_LIYA = String.raw`\b(?:pi|pee|kha|nigal) (?:li|lia|liya|lee|ga)`;
/** The same in Hindi: पी लिया, खा ली, निगल गया. */
const PI_LIYA_HI = '(?:पी|खा|निगल) (?:ली|लिय|गय|गई)';
/** Things in a home that poison when swallowed. */
const HOUSE_POISON = String.raw`\b(?:phenyl|phenol|kerosene|mitti ka tel|acid|tezaab|tejab|harpic|bleach|pesticide|keetnashak|toilet cleaner|floor cleaner)\b`;
const HOUSE_POISON_HI = '(?:फिनाइल|केरोसिन|मिट्टी का तेल|तेज़?ाब|एसिड|कीटनाशक|हार्पिक)';
/** Chest (Hinglish): seene, seena, chhati, chaati. */
const SEENA = String.raw`\b(?:seen[ae]|chh?a+ti)\b`;
/** Sweat (Hinglish): paseena, pasina. */
const PASEENA = String.raw`\bpas(?:ee|i)na\b`;
/** A heart attack, by name. */
const HEART_ATTACK = String.raw`\bheart ?attack\b|\bdil ka daur[ae]\b`;

/**
 * Clear dangers the first version of the backstop let through: a practice check-in that opened with
 * one of them could end green (emulator test, 10 Nov 2026). Each has an English, a Hinglish and a
 * Hindi form in tests/domain/urgentProbes.ts.
 */
const MORE_URGENT_FRAGMENTS: RegExp[] = [
  // Heart attack, and chest pain with sweating in Hinglish and Hindi
  new RegExp(HEART_ATTACK),
  /हार्ट अटैक/,
  /दिल का दौरा/,
  new RegExp(String.raw`${SEENA}[^.!?]*\bdard\b[^.!?]*${PASEENA}`),
  new RegExp(String.raw`${PASEENA}[^.!?]*${SEENA}[^.!?]*\bdard\b`),
  /(?:सीने|छाती)[^.!?।]*दर्द[^.!?।]*पसीन/,
  /पसीन[^.!?।]*(?:सीने|छाती)[^.!?।]*दर्द/,

  // Stroke signs. "had a stroke" is history and is left alone.
  /\b(?:having|getting) a stroke\b/,
  /\bstroke (?:aa|aya|ho|pad)/,
  /\blakwa\b/,
  /\bparalysis (?:attack|ho|aa|maar)/,
  /लकवा/,
  /\bface (?:is |has |was )?droop/,
  /\bslurr(?:ed|ing)\b/,
  /\b(?:muh|munh|mooh|chehra)\b[^.!?]*\bte[dr]h?a\b/, // "the mouth has gone crooked" (Hinglish)
  /(?:मु[ँं]?ह|चेहरा)[^.!?।]*टेढ़?ा/,
  new RegExp(String.raw`\bek (?:taraf|side)\b[^.!?]*\bkaam ${NAHI}\b`), // "one side is not working"
  new RegExp(`एक तरफ़?[^.!?।]*काम ${NAHIN_HI}`),

  // Breathing: gasping, "a lot of trouble breathing", suffocating, a swelling throat or tongue
  /\bgasping\b/,
  /\b(?:throat|tongue) (?:is |has |was )?(?:swelling|swollen|swelled)\b/,
  new RegExp(String.raw`${SAANS} lene (?:mein|me|main) ${BAHUT} (?:takleef|taklif|dikkat|pareshani|mushkil)`),
  new RegExp(String.raw`${SAANS} ${BAHUT} (?:phool|phul)`),
  /\bdu?m ghut/,
  /दम घुट/,
  new RegExp(`${SAANS_HI} लेने मे[ँं]? बहुत (?:ज़?्यादा )?(?:तकलीफ|दिक्कत|परेशानी|मुश्किल)`),

  // A baby, or the whole face or body, gone blue (a blue hand after a knock is a bruise)
  /\b(?:baby|child|face|body)\b[^.!?]*\b(?:turned|turning|gone|going|went) blue\b/,
  /\b(?:baby|bachch?[aei]|bacch?[aei]|shishu|chehra|sharir)\b[^.!?]*\bneel[ai] pad/,
  /(?:बच्च|शिशु|चेहरा|शरीर)[^.!?।]*नील[ाी] पड/,

  // Blood in vomit or cough, and "a lot of blood is coming"
  /\b(?:vomit(?:ing|ed|s)?|throwing up|threw up|cough(?:ing|ed)?|spitting)\s+(?:up\s+)?blood\b/,
  /\bblood in (?:the |his |her |my )?vomit/,
  new RegExp(String.raw`${KHOON} ki ult[iy]`),
  new RegExp(String.raw`\bult[iy] (?:mein|me|main) ${KHOON}`),
  /ख़?ून की उल्टी/,
  /उल्टी मे[ँं]? ख़?ून/,
  new RegExp(String.raw`${BAHUT} ${KHOON} (?:aa|ja|gir)`),
  /बहुत (?:ज़?्यादा )?ख़?ून (?:आ|जा|गिर)/,

  // A seizure said with the English word in Hinglish; will not open the eyes; cannot be woken
  /\b(?:seizure|convulsion)s? (?:ho|aa|pad)/,
  new RegExp(String.raw`\ba+nkh(?:e|en|ein)? ${NAHI} khol`),
  new RegExp(`आ[ँं]?ख(?:े[ँं]?)? ${NAHIN_HI} खोल`),
  new RegExp(String.raw`\b(?:uth|jaag|jag) ${NAHI} rah`),
  new RegExp(`(?:उठ|जाग) ${NAHIN_HI} रह`),

  // Overdose: the word, or many tablets at once
  /\boverdos/,
  /ओवरडोज/,
  /\b(?:took|taken|swallowed|ate|eaten|had)\s+(?:too many|a lot of|lots of|all (?:the|his|her|my))\s+(?:sleeping\s+)?(?:tablets|pills|medicines)\b/,
  new RegExp(String.raw`${BAHUT}\b[^.!?]*\bgoli(?:yan|ya|yaan|yon)?\b[^.!?]*\bkha (?:li|lia|liya|lee|ga)`),
  /बहुत (?:सारी |ज़?्यादा )?गोलिया[ँं]?[^.!?।]*खा (?:ली|लिय|गय|गई)/,

  // Household poisons swallowed
  new RegExp(String.raw`\b(?:drank|drunk|swallowed)\b[^.!?]*${HOUSE_POISON}`),
  new RegExp(String.raw`${HOUSE_POISON}[^.!?]*${PI_LIYA}`),
  new RegExp(`${HOUSE_POISON_HI}[^.!?।]*${PI_LIYA_HI}`),

  // Electric shock
  /\belectric (?:shock|current)\b/,
  /\belectrocut/,
  /\bcurrent lag/,
  /\bbijli ka (?:jhatka|current|shock)\b/,
  /कर(?:ं|न्)ट लग/,
  /बिजली का झटका/,

  // A fall from a height, a head injury with vomiting, a bad burn
  /\b(?:fell|fallen|fall) (?:from|off) (?:the |a )?(?:roof|terrace|balcony|tree|height)\b/,
  /\b(?:chh?at|balcony|ped)\s+se gir/,
  /(?:छत|बालकनी|पेड़?) से गिर/,
  /\bhead injury\b[^.!?]*\bvomit/,
  /\bsir\b[^.!?]*\bchot\b[^.!?]*\bult[iy]/,
  /सिर[^.!?।]*चोट[^.!?।]*उल्टी/,
  /\bsevere(?:ly)? burn/,
  new RegExp(String.raw`${BAHUT} jal ga`),
  /बहुत (?:ज़?्यादा )?जल ग/,
];

/**
 * Wording that signals an emergency. The fragments are joined with "|" below and
 * matched against normalised text. `[^.!?]*` links two phrases inside one sentence only.
 */
const URGENT_FRAGMENTS: RegExp[] = [
  // Breathing
  /\b(?:can't|cant|can ?not|unable to|not able to|couldn't|couldnt|could not)\s?breathe?\b/,
  /struggling to breathe/,
  /severe\s+(?:trouble|difficulty)\s+breathing/,
  /severe\s+(?:shortness of breath|breathlessness)/,
  /\b(?:not|isn't|isnt|wasn't|wasnt|stopped|stop) breathing\b/,
  /\bbreathing (?:has |had )?stopped\b/,
  new RegExp(String.raw`${SAANS} ${NAHI}\b`), // "no breath" (Hinglish)
  new RegExp(String.raw`${SAANS} (?:ruk|band ho) ga(?:yi|yee|i|ya|ye)\b`), // "breath has stopped"
  new RegExp(`${SAANS_HI} ${NAHIN_HI}`), // "no breath" (Hindi)
  new RegExp(`${SAANS_HI} (?:रुक|${BAND_HI} हो) ग`), // "breath has stopped" (Hindi)

  // Chest pain, only when it persists or comes with other warning signs
  /persistent chest pain/,
  /chest pain[^.!?]*(?:sweat|breathless|spreading)/,

  // Unconscious, collapsed, not waking or not responding
  /unconscious/,
  /behosh/, // "unconscious" (Hinglish)
  /बेहोश/, // "unconscious" (Hindi)
  /not waking/,
  /\bfaint(?:ed|ing)\b/,
  /\bpassed out\b/,
  /\bcollaps(?:ed|ing)\b/,
  /\bunresponsive\b/,
  /\bnot respond(?:ing|ive)\b(?! to\b)/, // but not "not responding to medicine"
  new RegExp(String.raw`\bhosh (?:mein |me )?${NAHI}\b`), // "not conscious" (Hinglish)
  new RegExp(String.raw`\bjawab ${NAHI} de`), // "not responding" (Hinglish)
  new RegExp(`${HINDI_START}होश (?:मे\u0902 )?${NAHIN_HI}`), // "not conscious" (Hindi), not बेहोश
  new RegExp(`जवाब ${NAHIN_HI} दे`), // "not responding" (Hindi)

  // Blue lips
  /blue lips/,
  /\blips? (?:are |is |look |looks |turned |turning |went |have gone |have turned )?blue\b/,
  /\bhon?th? neel[aei]\b/, // "lips blue" (Hinglish)
  /हो\u0902?ठ नील/, // "lips blue" (Hindi)

  // Seizure
  /having a seizure/,
  /\b(?:had|has|having|got|getting)\s+(?:an?\s+)?(?:seizure|convulsion)s?\b/,
  /\b(?:convulsing|seizing)\b/,
  /\bfits? (?:aa|aaye|aaya|aayi|aye|aya|aai|pad|pade|pada|padi)/, // "fits are coming" (Hinglish)
  /\bjhat?ke (?:aa|lag|pad)/, // "jerks are coming" (Hinglish)
  /\bdaur[ae] (?:pad|aa|aay|aya|aye)/, // "a fit came on" (Hinglish)
  /\bmirgi ka daura\b/,
  /दौर[ाे] (?:प\u0921\u093C|आ)/, // "a fit came on" (Hindi)
  /मिर्गी का दौरा/,
  /झटके (?:आ|लग)/,

  // One-sided weakness
  /one.side[^.!?]*weak/,

  // Self-harm
  ...SELF_HARM_FRAGMENTS,

  // Bleeding that will not stop, or heavy bleeding
  /bleeding[^.!?]*(?:won't stop|wont stop|will not stop|doesn't stop|doesnt stop|does not stop|cannot stop|can't stop|cant stop|can not stop|not stopping|isn't stopping)/,
  /(?:heavy|uncontrollable)\s+bleeding/,
  /\bbleeding (?:very )?(?:heavily|profusely|a lot)\b/,
  new RegExp(String.raw`${KHOON}[^.!?]*(?:${NAHI} ruk|ruk ${NAHI}|band ${NAHI}|${NAHI} band)`), // Hinglish
  new RegExp(String.raw`\bbahut (?:zyada |jyada )?${KHOON} (?:beh|bah|nikal)`), // "a lot of blood" (Hinglish)
  /बहुत (?:ज\u093C?्यादा )?ख\u093C?ून (?:बह|निकल)/, // "a lot of blood" (Hindi)
  new RegExp(`ख\u093C?ून[^.!?\u0964]*(?:रुक ${NAHIN_HI}|${NAHIN_HI} रुक|${BAND_HI} ${NAHIN_HI}|${NAHIN_HI} ${BAND_HI})`), // Hindi

  // Any bleeding in pregnancy, heavy or not (device check N3)
  new RegExp(`${PREGNANT}[^.!?।]*${BLEEDING}|${BLEEDING}[^.!?।]*${PREGNANT}`),

  // Poison
  /\b(?:swallowed|drank|drunk|ate|eaten|took|taken|consumed)\s+(?:some\s+|the\s+|a\s+)?(?:rat\s+|insect\s+|pest\s+|bug\s+)?poison/,
  /\bpoison(?:ed)? (?:my|him|her|them)sel(?:f|ves)\b/,
  /\b(?:zeher|zehar|zahar|zaher|jeher|jehar|jahar)\b/, // "poison" (Hinglish)
  /\bpoison (?:kha|pi|pee)/,
  /ज\u093C?हर/, // "poison" (Hindi)

  // Snake bite
  /\bsnake ?bite\b/,
  /\bbitten by (?:a )?snake\b/,
  /\bsnake (?:has |had )?bit\b/,
  /\bsa+n?p\b[^.!?]*\bkaa?t/, // "a snake bit" (Hinglish)
  /सा[\u0901\u0902]?प[^.!?\u0964]*काट/, // "a snake bit" (Hindi)

  // Choking
  /\bchok(?:ing|ed)\b/,
  /\bgal[ae]\b[^.!?]*\bata?k/, // "something stuck in the throat" (Hinglish)
  /गले[^.!?\u0964]*अटक/, // (Hindi)

  // Sudden severe symptoms
  /worst headache/,
  /sudden[^.!?]*weakness/,
  /sudden\s+(?:severe|worst)\s+headache/,

  ...MORE_URGENT_FRAGMENTS,
];

const join = (fragments: RegExp[]) => new RegExp(fragments.map((fragment) => fragment.source).join('|'), 'i');
const URGENT = join(URGENT_FRAGMENTS);
const SELF_HARM = join(SELF_HARM_FRAGMENTS);

/**
 * Remove explicit, local denials ("no chest pain", "chest pain nahi hai") so they
 * are not read as symptoms. Only a denial directly followed by a pause or by
 * "but", "and" or "or" is removed. Uncertainty ("not sure"), "no longer" and an
 * unknown history are never treated as the symptom being absent.
 */
export function positiveSymptomText(text: string): string {
  return (
    text
      // "no / without / denies" + symptom, at the end of a clause:
      //   "no chest pain", "denies fever.", "without cough, but ...", "no breathing problem"
      .replace(
        /\b(?:no|without|deny|denies|denying)\s+(?:any\s+)?(?:chest pain|shortness of breath|breathing (?:difficulty|problems?|trouble|issues?)|(?:difficulty|trouble|problems?) (?:in )?breathing|fever|cough|headache|vomiting|bleeding|weakness|fainting|seizures?)(?=\s*(?:[,.!?;]|$|but\b|and\b|or\b))/gi,
        ' ',
      )
      // Hinglish: "chest pain nahi hai", "fever is absent"
      .replace(
        /\b(?:chest pain|fever|cough|headache|vomiting)\s+(?:is\s+)?(?:absent|nahi hai|nahin hai)\b/gi,
        ' ',
      )
  );
}

// More denials, applied to normalised text.
/** "not unconscious", "never had a seizure", "did not faint", "no fits", "not struggling to breathe", "not bleeding" */
const NOT_SYMPTOM =
  /\b(?:not|never|no|(?:did|was|is|has|had)n'?t)\s+(?:(?:had|having|been|any|an?|get|got)\s+){0,2}(?:unconscious(?:ness)?|faint(?:ed|ing)?|passed out|collapsed|(?:seizure|convulsion|fit)s?|struggling to breathe|chok(?:ed|ing)|bleeding)\b/g;
/** "na behoshi na ulti", "न बेहोशी है न उल्टी": neither unconscious nor vomiting */
const NEITHER = new RegExp(`(?:\\b(?:na|bina)|${HINDI_START}(?:न|ना|बिना)) (?:behoshi?|ulti|vomit(?:ing)?|बेहोशी?|उल्टी)`, 'g');
/** "behosh nahi hai" (Hinglish): not unconscious */
const NOT_BEHOSH = new RegExp(String.raw`\bbehosh ${NAHI}(?: (?:hai|hoon|hain))?\b`, 'g');
/** "बेहोश नही\u0902" (Hindi): not unconscious */
const NOT_BEHOSH_HI = new RegExp(`बेहोश ${NAHIN_HI}`, 'g');
/** "bleeding nahi hai", "ब्लीडिंग नहीं है": no bleeding. Not "bleeding nahi ruk rahi". */
const NOT_BLEEDING = new RegExp(String.raw`(?:\bbleeding|ब्लीडिंग) (?:${NAHI}\b|${NAHIN_HI}(?![ँं]))(?! (?:ruk|band|रुक|${BAND_HI}))`, 'g');
/** "saanp ne nahi kaata", "साँप ने नहीं काटा": it was not a snake */
const NOT_SNAKE = new RegExp(String.raw`(?:\bsa+n?p|सा[ँं]?प) (?:(?:ne|ने) )?(?:${NAHI}|${NAHIN_HI}) (?:kaa?t|काट)`, 'g');
/** "khoon nahi aa raha" (Hinglish): no blood. Not "khoon nahi ruk raha", blood that will not stop. */
const NOT_KHOON = new RegExp(String.raw`${KHOON} ${NAHI}\b(?! (?:ruk|band))`, 'g');
/** "ख़ून नहीं आ रहा" (Hindi): no blood. Not "ख़ून नहीं रुक रहा". */
const NOT_KHOON_HI = new RegExp(`ख़?ून ${NAHIN_HI}(?![ँं]| (?:रुक|${BAND_HI}))`, 'g');
/** "saans nahi phool rahi" (Hinglish): not out of breath */
const NOT_BREATHLESS = new RegExp(String.raw`${SAANS} ${NAHI} (?:phool|phul|chadh|chad|charh)\w*`, 'g');
/** "सा\u0901स नही\u0902 फूल रही" (Hindi): not out of breath */
const NOT_BREATHLESS_HI = new RegExp(`${SAANS_HI} ${NAHIN_HI} (?:फूल|फुल|च\u0922)`, 'g');

/** "no heart attack", "not a heart attack", "not an overdose" */
const NOT_NAMED = /\b(?:no|not|never had)\s+(?:an?\s+)?(?:heart ?attack|stroke|overdose|paralysis)\b/g;
/** "heart attack nahi hai", "lakwa nahi hai" (Hinglish) */
const NAMED_NAHI = new RegExp(String.raw`(?:${HEART_ATTACK}|\blakwa\b|\bstroke\b|\boverdose\b) ${NAHI}\b`, 'g');
/** "हार्ट अटैक नहीं है", "लकवा नहीं" (Hindi) */
const NAMED_NAHI_HI = new RegExp(`(?:हार्ट अटैक|दिल का दौरा|लकवा) ${NAHIN_HI}`, 'g');
/** Words that put a heart attack in the past: "2 years ago", "2 saal pehle", "last year", "history of". */
const LONG_AGO = /\b(?:saal|sal|mahine|mahina|hafte|hafta|years?|months?|weeks?) (?:pehle|pahle|ago|back)\b|\blast (?:year|month|week)\b|\bpichh?le (?:saal|sal|mahine|hafte)\b|\bhistory\b|\bbachpan\b|\bchildhood\b|साल पहले|बचपन/;
const OLD_EVENTS = new RegExp(String.raw`${HEART_ATTACK}|\bsnake ?bite\b|\bsa+n?p ne ka+t|सा[ँं]?प ने काट|\b(?:seizure|convulsion|fit)s?\b`, 'g');

/**
 * Takes a heart attack, a snake bite or a fit out of any clause that dates it in the past ("he had a
 * heart attack 2 years ago"), so an old one is history and not today's emergency. Only those words
 * go: any other danger in the same clause is still read.
 */
function withoutOldEvents(text: string): string {
  return text.replace(/[^.!?,;।]+/g, (clause) => (LONG_AGO.test(clause) ? clause.replace(OLD_EVENTS, ' ') : clause));
}

/**
 * True when the text describes a clear emergency, such as "I cannot breathe" or
 * "saans nahi aa rahi". Denials ("no chest pain", "behosh nahi hai", "saans nahi phool rahi")
 * do not count, but a denial next to a real danger does ("no fever but I cannot breathe").
 *
 * `person` says how old they are, when that is known: a baby who will not feed is an emergency.
 */
export function hasUrgentWords(text: string, person: Person = {}): boolean {
  return matchesUrgentPattern(text) || hasSelfHarmWords(text) || emergenciesIn(text, person).length > 0;
}

function matchesUrgentPattern(text: string): boolean {
  const symptoms = withoutOldEvents(positiveSymptomText(normaliseForMatching(text)))
    .replace(NOT_NAMED, ' ')
    .replace(NAMED_NAHI, ' ')
    .replace(NAMED_NAHI_HI, ' ')
    .replace(NOT_SYMPTOM, ' ')
    .replace(NEITHER, ' ')
    .replace(NOT_BLEEDING, ' ')
    .replace(NOT_SNAKE, ' ')
    .replace(NOT_BEHOSH, ' ')
    .replace(NOT_BEHOSH_HI, ' ')
    .replace(NOT_BREATHLESS, ' ')
    .replace(NOT_BREATHLESS_HI, ' ')
    .replace(NOT_KHOON, ' ')
    .replace(NOT_KHOON_HI, ' ');
  return URGENT.test(symptoms);
}

/**
 * True when the text talks of ending one's life or of self-harm. Every such text is also urgent;
 * a red result it triggers adds the Tele-MANAS helpline first.
 */
export function hasSelfHarmWords(text: string): boolean {
  return SELF_HARM.test(normaliseForMatching(text)) || saysSelfHarm(text);
}
