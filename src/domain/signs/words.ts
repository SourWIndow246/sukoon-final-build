// The word lists behind the emergency and caution rules: one idea to a list, in English, Hinglish
// and Hindi. lexicon.ts explains how a list is written and how spelling is folded, so only spellings
// that differ in sound need their own entry ("jeebh" and "zubaan", not "jeebh" and "jibh").
//
// A list holds words, never a judgement: which ideas together make an emergency is decided in
// emergencies.ts, and what only needs a doctor's look in worries.ts. The lists are in wordLists/.

import { createLexicon, type Reading } from './lexicon';
import { BODY_WORDS } from './wordLists/body';
import { HARM_WORDS } from './wordLists/harm';
import { ILLNESS_WORDS } from './wordLists/illness';
import { MIND_WORDS } from './wordLists/mind';

/** Everyday phrases that contain a sign's word and are not one. */
const IGNORE = `
  khoon ki kami, hair fall|loss|falling, cold ~ winter|ac, machhar|macchar|keede|chuhe ~ marna|maarna,
  blood|khoon test|tests|report|group|pressure|sugar|donat*, blood|khoon ki|ka jaanch|janch|jaach|test|report,
  burnt the ~ roti|toast|food|rice|milk, confused about|which|whether|what|if|how, heart burn, sun burn*,
  sunburn*, heartburn, a cold, common cold, bad cold, cold and|n cough|flu|fever, cough and|n cold,
  cold weather|season|water|drink|drinks|air|wind|cough, caught|catch|catching cold, thand lag*, thand ka mausam,
  thand|thande me|ki|ke|ka|se, thanda|thande pani|paani,
  not answering|picking ~ phone|call|calls|door|text|message|messages, phone nahi utha*, dil|hairan|sharam jal*,
  not respond*|react* to ~ medicine*|tablet*|treatment|antibiotic*|dawa*, fell asleep, fallen asleep,
  fell sick|ill, no urine|urinary problem|issue|trouble,
  dard|garmi|thand|bhook|bhukh|hansi|hasi|bore|boredom|sharm se mar*, hot day|weather|season|summer,
  garam mausam, eye brow*, lip stick, chest cold, back pack, thodi|thode der|time|samay|waqt|din,
  thoda time|samay|waqt, a little while|bit ago, little while|time|bit ago, little ago, short while ago,
  chest congestion, heavy weight|weights ~ utha*|lift*, lift* ~ heavy weight|weights,
  roti|chawal|khichdi|toast|doodh|sabzi|sabji|dal|daal|khana|cake jal ga|gaya|gayi,
  toast|roti|cake|chapati burnt|burned, food|milk|rice|dal|curry got|was|is burnt|burned,
  sap level|report|system|software|training|team|login,
  video|videos|movie|film|article|news|documentary ~ snake*|bites|saanp|drowning,
  fits me|well|fine|properly|nicely|good|perfectly, for|of fits, fits ki|ke|ka|medicine|tablet*|dawa|dawai,
  no|never ~ fits ~ medicine,
  clinic|hospital|doctor|dawa|dawai|report|parchi|chemist|medical|lab|shop|store ~ kahan|kaha, date of|for,
  what day ~ start*|began|appointment*, medicine|medicines|tablet|tablets|doctor|doctors name|names,
  name of ~ medicine*|tablet*|doctor|clinic|cream, naam ~ dawa|dawai|goli|doctor,
  confus* ~ kaunsi|konsi|kaun|kon|kya,
  expecting ~ guest*|visitor*|relative*|rain|results|parcel|company|call|people,
  milk|feed since|for 1|one|an|2|two hour|hours|hr|hrs, cold|iced|thandi|thanda tea|coffee|chai,
  # month|months|mahina|mahine|week|weeks ago|back|old|se|pehle|since, since|for|from|past|last # month|months,
  like ~ period|periods, period|periods jaisa|jaisi|jaise, missed ~ period|periods, no period|periods,
  period|periods nahi ~ aa|aaya|aaye|hua,
  खून की कमी, खून की|का जाँच|जाच|टेस्ट|रिपोर्ट, ब्लड टेस्ट|प्रेशर|शुगर, ठंड लग*, ठंड में|की|के|का|से,
  ठंडा|ठंडे पानी, फोन नहीं उठा*, दर्द|गर्मी|ठंड|भूख|हँसी|हसी से मर*,
  small|little|tiny|chhota|chhoti|chhote|छोटा|छोटी|छोटे +son|daughter|brother|sister|boy|girl|child|children|kid|kids|baby|babies|one|cousin|nephew|niece|bachcha|bachchi|bachche|bacche|bete|beta|beti|bhai|behen|behan|bahan|ladka|ladki|ladke|wale|wala|wali|munna|बेटे|बेटा|बेटी|भाई|बहन|बच्चे|बच्चा|बच्ची|लड़का|लड़की|लड़के|वाले|वाली,
  थोड़ी|थोड़े देर|समय|दिन, थोड़ा समय|वक्त, khoon|blood|खून me|में ~ sugar|शुगर|cholesterol,
  रोटी|चावल|खिचड़ी|दूध|सब्जी|दाल|खाना जल गया,
  dawa|dawai|goli|tablet|doctor|दवा|दवाई|गोली|डॉक्टर ka|ki|का|की naam|नाम ~ bhool*|bhul*|yaad|भूल*|याद,
  ulta|ulti|उल्टा|उल्टी seedha|sidha|seedhi|सीधा|सीधी ~ kha|khaya|khana|खा|खाया|खाना
`;

/** Every list, by name. Only for reading: tests check that no entry is spelled like an everyday word. */
export const LISTS = { ...BODY_WORDS, ...MIND_WORDS, ...HARM_WORDS, ...ILLNESS_WORDS };

export type SignName = keyof typeof LISTS;
export type Said = Reading<SignName>;

let read: ((text: string) => Said) | undefined;
let last: { text: string; said: Said } | undefined;

/**
 * What a text says. The lists are prepared on the first call, so opening the app does not wait for
 * them. The last reading is kept, because several rules ask about the same message one after another.
 */
export function readSigns(text: string): Said {
  read ??= createLexicon<SignName>(LISTS, IGNORE);
  if (last?.text !== text) last = { text, said: read(text) };
  return last.said;
}
