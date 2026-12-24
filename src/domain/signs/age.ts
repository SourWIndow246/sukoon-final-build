// Reads a baby's age out of a message, to tell a baby under three months: "10 day old", "15 din ka
// bachcha", "will be 6 weeks tomorrow", "born 9 days back". How long an illness has lasted is not an
// age: "bukhar 3 din ka hai". Works on text from withPlainFigures().

/** Under this many months, fever or a cold body is an emergency. */
export const YOUNG_BABY_MONTHS = 3;

const NUMBER = String.raw`(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|ten|ek|do|teen|char|paanch|chhe|saat|aath|nau|das|pandrah|bees|pachis|tees|chalis|chaalis|dedh|nine|fifteen|twenty|एक|दो|तीन|चार|पा[ँं]च|छह|सात|आठ|नौ|दस|प[ंन]्?द्रह|बीस|पच्चीस|तीस|चालीस|डेढ़|ढाई)`;
const UNIT = '(days?|din|दिन|weeks?|haf?te|हफ़?्ते|months?|mahin[ae]|maheen[ae]|महीने|माह)';
const COUNT = `${NUMBER}(?: and (?:a )?half)?[ -]?${UNIT}`;
const BABY = '(?:bab|infant|newborn|bach|bacc|baccha|munn|shishu|beta|beti|child|son|daughter|बच्च|शिशु|मुन्न|बेट)';
const BABY_WORD = new RegExp(BABY);

/** Each finds a number and a unit that say how old someone is. */
const AGES = [
  `${COUNT}[ -]?(?:old|(?=${BABY})|(?:ka|ki|ke|का|की|के)(?= (?:${BABY}|hai|h\\b|है)|$))`,
  // "baby 1 month, fever": not days, which would be how long the fever has lasted
  `(?:bab(?:y|e)|infant|bachch?[aei]|bacch?[aei]|बच्च[ाीे]|शिशु) ${NUMBER} (weeks?|haf?te|हफ़?्ते|months?|mahin[ae]|महीने|माह)(?! (?:ago|back|se|since|pehle|of|से|पहले))`,
  `\\b(?:is|just|only|turn(?:s|ed|ing)?|complet(?:e|es|ed|ing)|finish(?:es|ed|ing)?|reach(?:es|ed|ing)?|barely|hardly|abhi|sirf|bas) (?:just |only |about |almost |barely |nearly |hardly )?${COUNT}(?! (?:ago|back|se|since|pehle))`,
  `\\bborn (?:just |only |about )?${COUNT}`,
  `${COUNT} (?:ago|back|pehle|pahle|पहले) (?:born|paida|janm|janam|delivery|hua|hui|पैदा|जन्म)`,
  `(?:paida|janm|janam|पैदा|जन्म)(?: \\S+){0,3} ${COUNT}`,
  `${COUNT} (?:poor[ae]|pur[ae]|complete|पूरे|पूरा)`,
].map((source) => new RegExp(source));

/** "not even a month old", "under two months", "ek mahine se kam", "born last week". */
const NOT_YET = /\bborn (?:just |only )?(?:today|yesterday|this week|last week|last month|this month|recently|few days)\b|\b(?:kal|parso|pichhle hafte|isi hafte|pichhle mahine) (?:hi )?(?:paida|janm|hua|hui)|(?:कल|परसों|पिछले हफ़?्ते|इसी हफ़?्ते|पिछले महीने) (?:ही )?(?:पैदा|जन्म|हुआ|हुई)|\b(?:not (?:even|yet)|less than|under|below) (?:a|an|one|1|two|2|three|3) (?:weeks?|months?)\b|\b(?:ek|do|1|2) mahin[ae] (?:bhi nah?i|se kam)|(?:एक|दो|1|2) महीने (?:भी नहीं|से कम)/;

/** An illness, or "for" and "since", just before the number: it says how long, not how old. */
const HOW_LONG = /(?:\b(?:fever|cold|cough|bukhar|bukhaar|khansi|zukam|jukam|dast|rash|ill|sick|unwell|since|for|from|last|past|se)|बुखार|खाँसी|खांसी|जुकाम|दस्त|से)(?: (?:is|was|has been|just|only|about|sirf|bas|abhi|hua|the))*\s*$/;

const FEW: Record<string, number> = { one: 1, ek: 1, एक: 1, dedh: 1.5, 'डेढ़': 1.5, two: 2, do: 2, दो: 2 };

function isYoung(number: string, unit: string): boolean {
  const count = Number.isNaN(Number(number)) ? (FEW[number] ?? YOUNG_BABY_MONTHS) : Number(number);
  if (/^(?:day|din|दिन)/.test(unit)) return count < YOUNG_BABY_MONTHS * 30;
  if (/^(?:week|ha|ह)/.test(unit)) return count < (YOUNG_BABY_MONTHS * 30) / 7;
  return count < YOUNG_BABY_MONTHS;
}

/** The words say the person is a baby under three months. `age` is the profile's, in whole years. */
export function saysUnderThreeMonths(text: string, age?: number): boolean {
  if (age !== 0 && !BABY_WORD.test(text)) return false;
  if (NOT_YET.test(text)) return true;
  return AGES.some((pattern) => {
    const found = pattern.exec(text);
    return found !== null && !HOW_LONG.test(text.slice(0, found.index)) && isYoung(found[1], found[2]);
  });
}
