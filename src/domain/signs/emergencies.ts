// What counts as a clear emergency in the person's own words. Each rule names one sign and says
// which ideas (words.ts) must stand together for it. A rule needs clear words, because a red ends
// the check-in at once; worries.ts catches what is less clear. No rule names an illness to anyone:
// the result only says to get help.
//
// The signs follow public lists of danger signs: the WHO/ICRC/MSF Integrated Triage Tool, India's
// IMNCI chart booklet for young children, and the NHS pages on calling an ambulance.

import { type Said, readSigns } from './words';

/** What is known about the person, when it is known. Age in whole years: 0 is a baby under one. */
export type Person = { age?: number };

type Rule = (said: Said, person: Person, text: string) => boolean;

// ---- Age ----------------------------------------------------------------------------------------------

/** The child is under this age, by the profile, or by words such as "baby" when there is no age. */
const under = (years: number, said: Said, { age }: Person) => (age === undefined ? said.has('BABY') : age < years);

const NUMBER = String.raw`(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|ten|ek|do|teen|char|paanch|chhe|saat|aath|nau|das|pandrah|bees|pachis|tees|chalis|chaalis|dedh|nine|fifteen|twenty|एक|दो|तीन|चार|पा[ँं]च|छह|सात|आठ|नौ|दस|प[ंन]्?द्रह|बीस|पच्चीस|तीस|चालीस|डेढ़|ढाई)`;
const BABY_WORD = '(?:bab|infant|newborn|bach|bacc|baccha|munn|shishu|beta|beti|child|son|daughter|बच्च|शिशु|मुन्न|बेट)';
/** "10 day old", "15 din ka bachcha", "baby is 6 weeks old", "डेढ़ महीने की बच्ची". "3 din ka bukhar" is not an age. */
const AGE_IN_TEXT = new RegExp(
  `${NUMBER}(?: and (?:a )?half)?[ -]?(days?|din|दिन|weeks?|haf?te|हफ़?्ते|months?|mahin[ae]|maheen[ae]|महीने|माह)[ -]?(?:old|(?=${BABY_WORD})|(?:ka|ki|ke|का|की|के)(?= (?:${BABY_WORD}|hai|h\\b|है)|$))`,
);
const FEW: Record<string, number> = { one: 1, ek: 1, एक: 1, dedh: 1.5, 'डेढ़': 1.5, two: 2, do: 2, दो: 2 };
/** Under this many months, fever or a cold body is an emergency. */
export const YOUNG_BABY_MONTHS = 3;

/** The words say the baby is newly born or under three months. */
function saysYoungBaby(said: Said, text: string, { age }: Person): boolean {
  if (said.has('NEWBORN')) return true;
  const found = AGE_IN_TEXT.exec(text);
  if (found === null || (age !== 0 && !new RegExp(BABY_WORD).test(text))) return false;
  const count = Number.isNaN(Number(found[1])) ? (FEW[found[1]] ?? YOUNG_BABY_MONTHS) : Number(found[1]);
  if (/^(?:day|din|दिन)/.test(found[2])) return count < YOUNG_BABY_MONTHS * 30;
  if (/^(?:week|ha|ह)/.test(found[2])) return count < (YOUNG_BABY_MONTHS * 30) / 7;
  return count < YOUNG_BABY_MONTHS;
}

/** A body temperature in figures (99.5 to 108 °F, 37.8 to 42 °C) next to a word for it. */
const DEGREES = /(?:^|[^\d./])(99\.[5-9]|10[0-7](?:\.\d+)?|3[89](?:\.\d+)?|37\.[89]|4[01](?:\.\d+)?)(?![\d/])/;

/** The words say there is a fever, or a body hot to touch. */
export function saysFever(text: string, said: Said = readSigns(text)): boolean {
  return said.has('FEVERISH', 'HOT_BODY') || (DEGREES.test(text) && /\b(?:degrees?|f|thermomet|celsius)\b|°/.test(text));
}

/** The words say the body, or the hands and feet, are cold to touch. */
export const saysColdBody = (text: string, said: Said = readSigns(text)): boolean => said.has('COLD_BODY');

// ---- The rules ------------------------------------------------------------------------------------------

const vomitedBlood = (said: Said) => said.near('VOMIT', 'BLOOD', 8) || said.near('FROM_MOUTH', 'BLOOD', 4) || (said.has('COFFEE_VOMIT') && said.has('VOMIT'));

const RULES: Record<string, Rule> = {
  'chest pain that is severe, crushing, spreading or sweaty': (said) => {
    if (said.near('CHEST', 'CRUSHING', 8)) return true;
    if (!said.near('CHEST', 'PAIN')) return false;
    if (said.has('SPREADS', 'SWEAT', 'UNBEARABLE', 'BREATHLESS', 'BREATH_TROUBLE')) return true;
    return said.near('CHEST', 'SEVERE', 4) && said.near('SEVERE', 'PAIN', 1);
  },

  'severe trouble breathing': (said, person) => {
    if (said.near(['RIBS', 'CHEST'], 'PULLED_IN', 5) && (said.has('RIBS') || said.has('BREATH'))) return true;
    if (said.near('TRUNK', 'PULLED_IN', 4) && said.has('BREATH') && under(5, said, person)) return true;
    if (said.near('LIPS_TONGUE', 'BLUE', 5)) return true;
    if (said.has('INHALER_FAILS') && said.has('BREATH', 'BREATHLESS')) return true;
    if (said.has('NO_AIR')) return true;
    const short = said.has('BREATHLESS', 'BREATH_TROUBLE');
    if (short && (said.has('CANT_TALK', 'CANT_LIE') || said.near(['BREATHLESS', 'BREATH_TROUBLE'], 'SEVERE', 1))) return true;
    if (said.has('FAST_BREATH') && said.has('CANT_TALK')) return true;
    if (said.near('FACE', 'BLUE', 4) && said.has('BREATH')) return true;
    return said.near('FAST_BREATH', 'SEVERE', 1) && under(5, said, person) && said.has('ILL', 'LIMP', 'REFUSES_FEED');
  },

  'signs of a stroke': (said) => {
    const face = said.near('FACE', 'CROOKED') || said.has('DROOLING');
    const limb = said.near('LIMB', 'LIMP_LIMB', 5);
    const speech = said.has('SPEECH');
    if (said.near('FACE', 'CROOKED') && !said.has('SWOLLEN')) return true;
    if ([face, limb, speech].filter(Boolean).length >= 2) return true;
    if (speech) return said.has('SUDDEN');
    if (said.near('HALF_BODY', 'LIMP_LIMB', 5) && said.has('ONE_SIDED')) return true;
    return limb && said.has('SUDDEN') && said.near('LIMB', 'ONE_SIDED', 2);
  },

  'cannot be woken': (said) =>
    said.has('WONT_WAKE') || (said.has('NOT_REPLYING') && said.has('TRIED_WAKING')),

  'a fit': (said) => {
    if (said.has('FIT_NOW')) return true;
    if (said.has('EYES_ROLLED') && said.has('SHAKING', 'BODY_STIFF', 'FOAM', 'TEETH_CLENCHED', 'FEVERISH', 'WONT_WAKE', 'FELL')) return true;
    if (said.has('FOAM') && said.has('SHAKING', 'BODY_STIFF', 'FELL', 'FACE', 'SWALLOWED')) return true;
    if (said.has('TEETH_CLENCHED') && said.has('SHAKING', 'BODY_STIFF')) return true;
    if (said.near(['BODY', 'LIMB'], 'JERKING')) return true;
    return said.near(['BODY', 'LIMB'], 'SHAKING') && said.has('BODY_STIFF', 'WONT_WAKE', 'NOT_REPLYING', 'FOAM');
  },

  'new confusion, or confusion with illness': (said, { age }) =>
    said.has('CONFUSED') && (said.has('SUDDEN', 'ILL', 'HOT_BODY', 'FEVERISH', 'VERY_SLEEPY') || (age !== undefined && age >= 60)),

  'vomiting blood, or black stools with weakness': (said) => {
    if (vomitedBlood(said)) return true;
    const unwell = said.has('WEAK_PALE', 'FAINT');
    if (said.near('VOMIT', 'RED_DARK', 5)) return unwell || said.has('BLACK_STOOL');
    return said.has('BLACK_STOOL') && unwell;
  },

  'heavy bleeding': (said) =>
    said.near('BLOOD', 'WONT_STOP') ||
    (said.near('BLOOD', 'POURING', 3) && !said.has('SMALL')) ||
    (said.has('DEEP_WOUND') && said.has('BLOOD')),

  'a snake bite': (said) =>
    (said.has('SNAKE') && said.has('BITE')) || (said.has('BITE') && said.has('FANG_MARKS') && !said.has('MINOR_SWELLING_CAUSE', 'BITING_ANIMAL')),

  'swallowed a poison': (said) => said.near('POISON', 'SWALLOWED', 8),

  'swallowed too many tablets': (said, person) =>
    said.has('SWALLOWED') && said.near('TOO_MANY', 'TABLETS', 4) && (said.near('TABLETS', 'SWALLOWED', 6) || under(5, said, person)),

  'dangerous heat': (said) => {
    const failing = said.has('CONFUSED', 'FELL', 'NO_SWEAT', 'WONT_WAKE', 'NOT_REPLYING');
    if (said.has('HEATSTROKE') && failing) return true;
    if (said.has('HOT_PLACE') && said.has('CONFUSED')) return true;
    return said.has('HOT_PLACE', 'HEATSTROKE') && said.has('HOT_BODY', 'FEVERISH') && (failing || said.has('FAINT'));
  },

  'a severe allergic reaction': (said) => {
    const breath = said.has('BREATH_TROUBLE', 'BREATHLESS', 'NO_AIR', 'CANT_SWALLOW');
    const trigger = said.has('TRIGGER');
    const minor = said.has('MINOR_SWELLING_CAUSE');
    if (said.near('LIPS_TONGUE', 'SWOLLEN') && (!minor || breath)) return true;
    if (said.near('THROAT', 'CLOSING', 4)) return true;
    if (said.near('THROAT', ['SWOLLEN', 'TIGHT'], 5) && (trigger || breath)) return true;
    if (said.near('FACE', 'SWOLLEN') && (trigger || said.has('ALLERGY')) && !minor) return true;
    if (said.near('EYES', 'SWOLLEN') && trigger && !minor) return true;
    return said.has('HIVES') && (trigger || said.has('ALLERGY')) && (breath || said.has('FAINT', 'VOICE_CHANGED'));
  },

  'bleeding in pregnancy': (said) => said.has('PREGNANT') && said.has('BLOOD', 'SPOTTING', 'PADS_SOAKED'),

  'severe headache or changed sight in pregnancy': (said) =>
    said.has('PREGNANT') &&
    (said.has('VISION', 'HEADACHE_BAD') || (said.has('HEADACHE') && (said.has('UNBEARABLE') || said.near('HEADACHE', 'SEVERE', 2)))),

  'a small child who cannot drink or keep anything down': (said, person) => {
    if (under(1, said, person) && said.has('REFUSES_FEED', 'CANT_DRINK')) return person.age !== undefined || said.has('BABY');
    if (!under(5, said, person)) return false;
    return said.has('CANT_DRINK', 'VOMITS_ALL') || (said.has('REFUSES_FEED') && said.has('LIMP', 'VERY_SLEEPY'));
  },

  'a child drying out': (said, person) => {
    if (!said.has('DIARRHOEA', 'VOMIT') || !under(12, said, person)) return false;
    return said.has('SUNKEN_EYES', 'NO_URINE', 'LIMP', 'CANT_DRINK') || said.count('NO_TEARS', 'DRY_MOUTH', 'REFUSES_FEED', 'VERY_SLEEPY') >= 2;
  },

  'a large, deep or dangerous burn': (said, { age }) => {
    const spilled = said.near(['HOT_LIQUID', 'CORROSIVE'], 'SPILLED');
    const burnt = said.has('BURN') || (said.has('DEEP_BURN') && said.has('FIRE', 'HOT_LIQUID'));
    if (!burnt && !spilled && !(said.has('ON_FIRE') && said.has('LIMB', 'TRUNK', 'FACE'))) return false;
    // Under two, any burn or scald; in anyone, a burn on the face or neck, a big one, or a deep one.
    if (age !== undefined && age < 2) return true;
    if (said.has('DEEP_BURN')) return true;
    if (said.has('SMALL')) return false;
    const burning = ['BURN', 'HOT_LIQUID', 'CORROSIVE', 'SPILLED', 'ON_FIRE'] as const;
    // "hot tea burnt my tongue" is not a burnt face
    const drinkingBurn = said.has('MOUTH_FROM_FOOD', 'HOT_DRINK') && !spilled && !said.has('FIRE');
    if (said.near(['FACE', 'NECK', 'EYES'], burning, 8) && !drinkingBurn) return true;
    if (said.near('TRUNK', burning, 8) || said.has('ON_FIRE')) return true;
    if (said.has('BLISTERS') && (spilled || (age !== undefined && age < 12))) return true;
    return said.near('LARGE', ['LIMB', 'BURN'], 3);
  },

  'fever or a cold body in a young baby': (said, person, text) =>
    saysYoungBaby(said, text, person) && (saysFever(text, said) || saysColdBody(text, said)),

  'a head injury with a danger sign': (said) => {
    const danger = said.has('VERY_SLEEPY', 'CONFUSED', 'ODD_BEHAVIOUR', 'WONT_WAKE', 'VOMIT', 'FIT_NOW', 'CLEAR_FLUID', 'VISION', 'SPEECH');
    if (said.has('HEAD_HIT') && danger) return true;
    return said.has('HEAD_HIT', 'ACCIDENT') && said.near('EAR_NOSE', 'BLOOD', 5) && !said.has('SMALL');
  },

  'low sugar with drowsiness or confusion': (said) =>
    said.has('LOW_SUGAR') && said.has('CONFUSED', 'VERY_SLEEPY', 'FAINT', 'SWEAT', 'SHAKING'),

  'drowning or strangling': (said) => said.has('DROWNING'),
};

/** The names of the emergency signs the text clearly describes; empty when there is none. */
export function emergenciesIn(text: string, person: Person = {}, said: Said = readSigns(text)): string[] {
  return Object.keys(RULES).filter((sign) => RULES[sign](said, person, text));
}

/** The words speak of ending or seriously hurting oneself. */
export const saysSelfHarm = (text: string): boolean => readSigns(text).has('SELF_HARM');
