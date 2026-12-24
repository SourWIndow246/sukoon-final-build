// What a stored choice is called on the screen. Relations, gender, conditions and allergies are
// saved as one English word whatever the language, because the bloodline rules, "is this me" and the
// AI profile read them. Only the label changes. Anything the family typed itself is shown as typed.

import type { Lang } from '../domain/types';
import { say } from './say';

type Words = readonly [english: string, hindi: string, hinglish: string];

const RELATIONS: Record<string, Words> = {
  papa: ['Papa', 'पापा', 'Papa'],
  mummy: ['Mummy', 'मम्मी', 'Mummy'],
  dadi: ['Dadi', 'दादी', 'Dadi'],
  dada: ['Dada', 'दादा', 'Dada'],
  nani: ['Nani', 'नानी', 'Nani'],
  nana: ['Nana', 'नाना', 'Nana'],
  father: ['Father', 'पिता', 'Pita'],
  mother: ['Mother', 'माँ', 'Maa'],
  // Hindi has one word for each side of the family, and the English word does not say which side.
  grandfather: ['Grandfather', 'दादा / नाना', 'Dada / Nana'],
  grandmother: ['Grandmother', 'दादी / नानी', 'Dadi / Nani'],
  brother: ['Brother', 'भाई', 'Bhai'],
  sister: ['Sister', 'बहन', 'Behen'],
  son: ['Son', 'बेटा', 'Beta'],
  daughter: ['Daughter', 'बेटी', 'Beti'],
  husband: ['Husband', 'पति', 'Pati'],
  wife: ['Wife', 'पत्नी', 'Patni'],
  self: ['Me', 'मैं', 'Main'],
  pardada: ['Pardada', 'परदादा', 'Pardada'],
  pardadi: ['Pardadi', 'परदादी', 'Pardadi'],
  parnana: ['Parnana', 'परनाना', 'Parnana'],
  parnani: ['Parnani', 'परनानी', 'Parnani'],
  tau: ['Tau', 'ताऊ', 'Tau'],
  tai: ['Tai', 'ताई', 'Tai'],
  chacha: ['Chacha', 'चाचा', 'Chacha'],
  chachi: ['Chachi', 'चाची', 'Chachi'],
  bua: ['Bua', 'बुआ', 'Bua'],
  phupha: ['Phupha', 'फूफा', 'Phupha'],
  mama: ['Mama', 'मामा', 'Mama'],
  mami: ['Mami', 'मामी', 'Mami'],
  mausi: ['Mausi', 'मौसी', 'Mausi'],
  mausa: ['Mausa', 'मौसा', 'Mausa'],
  bhabhi: ['Bhabhi', 'भाभी', 'Bhabhi'],
  jija: ['Jija', 'जीजा', 'Jija'],
  cousin: ['Cousin', 'कज़िन', 'Cousin'],
  'father-in-law': ['Father-in-law', 'ससुर', 'Sasur'],
  'mother-in-law': ['Mother-in-law', 'सास', 'Saas'],
  // As with Grandfather: the English word does not say whose child it is.
  grandson: ['Grandson', 'पोता / नाती', 'Pota / Naati'],
  granddaughter: ['Granddaughter', 'पोती / नातिन', 'Poti / Naatin'],
  nephew: ['Nephew', 'भतीजा / भांजा', 'Bhatija / Bhanja'],
  niece: ['Niece', 'भतीजी / भांजी', 'Bhatiji / Bhanji'],
};

const GENDERS: Record<string, Words> = {
  female: ['Female', 'महिला', 'Mahila'],
  male: ['Male', 'पुरुष', 'Purush'],
  other: ['Other', 'अन्य', 'Anya'],
  unspecified: ['—', '—', '—'],
};

const KINDS: Record<string, Words> = {
  adult: ['Adult', 'बड़े', 'Bade'],
  child: ['Child', 'बच्चा', 'Bachcha'],
};

// A stored "BP" stays "BP": it may have been chosen for low BP, and a label must not rewrite it.
const CONDITIONS: Record<string, Words> = {
  diabetes: ['Diabetes', 'शुगर (डायबिटीज़)', 'Sugar (diabetes)'],
  bp: ['BP', 'बीपी', 'BP'],
  'high bp': ['High BP', 'हाई बीपी', 'High BP'],
  hypertension: ['High BP', 'हाई बीपी', 'High BP'],
  thyroid: ['Thyroid', 'थायराइड', 'Thyroid'],
  asthma: ['Asthma', 'दमा (अस्थमा)', 'Dama (asthma)'],
  'heart disease': ['Heart disease', 'दिल की बीमारी', 'Dil ki bimari'],
  'fatty liver': ['Fatty liver', 'फ़ैटी लिवर', 'Fatty liver'],
  cancer: ['Cancer', 'कैंसर', 'Cancer'],
  'mental health': ['Mental health condition', 'मानसिक सेहत की परेशानी', 'Mansik sehat ki pareshani'],
};

const ALLERGIES: Record<string, Words> = {
  penicillin: ['Penicillin', 'पेनिसिलिन', 'Penicillin'],
  sulfa: ['Sulfa', 'सल्फ़ा', 'Sulfa'],
  peanuts: ['Peanuts', 'मूँगफली', 'Moongphali'],
  dust: ['Dust', 'धूल', 'Dhool'],
  lactose: ['Lactose', 'दूध (लैक्टोज़)', 'Doodh (lactose)'],
};

/** The label for a known stored value, or the stored text itself when the family typed something else. */
function labelIn(table: Record<string, Words>, stored: string, lang: Lang): string {
  const key = stored.trim().toLowerCase();
  // Own keys only: a typed "constructor" is a word, not a label.
  return Object.prototype.hasOwnProperty.call(table, key) ? say(lang, ...table[key]) : stored;
}

/** "Husband" as "पति"; "Self" as "Me". A relation typed by the family stays as typed. */
export const relationLabel = (stored: string, lang: Lang): string => labelIn(RELATIONS, stored, lang);

/** "Female" as "महिला". Nothing chosen is a dash, never a guess. */
export const genderLabel = (stored: string, lang: Lang): string => labelIn(GENDERS, stored, lang);

/** "Adult" as "बड़े". */
export const kindLabel = (stored: string, lang: Lang): string => labelIn(KINDS, stored, lang);

/** A condition or a "runs in the family" flag: "hypertension" as "High BP", "Asthma" as "दमा (अस्थमा)". */
export const conditionLabel = (stored: string, lang: Lang): string => labelIn(CONDITIONS, stored, lang);

/** "Dust" as "धूल". */
export const allergyLabel = (stored: string, lang: Lang): string => labelIn(ALLERGIES, stored, lang);
