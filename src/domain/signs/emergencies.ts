// What counts as a clear emergency in the person's own words. Each rule names one sign and says
// which ideas (words.ts) must stand together for it. A rule needs clear words, because a red ends
// the check-in at once; worries.ts catches what is less clear. No rule names an illness to anyone:
// the result only says to get help.
//
// The signs follow public lists of danger signs: the WHO/ICRC/MSF Integrated Triage Tool, India's
// IMNCI chart booklet for young children, and the NHS pages on calling an ambulance.

import { saysUnderThreeMonths, YOUNG_BABY_MONTHS } from './age';
import { withPlainFigures } from './normalise';
import { type Said, readSigns } from './words';

export { YOUNG_BABY_MONTHS };

/** What is known about the person, when it is known. Age in whole years: 0 is a baby under one. */
export type Person = { age?: number };

/** `text` is normalised, with plain figures. */
type Rule = (said: Said, person: Person, text: string) => boolean;

// ---- Age ----------------------------------------------------------------------------------------------

/** The child is under this age, by the profile, or by words such as "baby" when there is no age. */
const under = (years: number, said: Said, { age }: Person) => (age === undefined ? said.has('BABY') : age < years);

/** The words say the baby is newly born or under three months. */
const saysYoungBaby = (said: Said, text: string, { age }: Person) => said.has('NEWBORN') || saysUnderThreeMonths(text, age);

/** A body temperature in figures (99.5 to 108 °F, 37.8 to 42 °C) next to a word for it. */
const DEGREES = /(?:^|[^\d./])(99\.[5-9]|10[0-7](?:\.\d+)?|3[89](?:\.\d+)?|37\.[89]|4[01](?:\.\d+)?)(?![\d/])/;

/** The words say there is a fever, or a body hot to touch. */
export function saysFever(text: string, said: Said = readSigns(text)): boolean {
  const plain = withPlainFigures(text);
  return said.has('FEVERISH', 'HOT_BODY', 'WARM_BODY') || (DEGREES.test(plain) && /\b(?:degrees?|f|thermomet|celsius)\b|°/.test(plain));
}

/** The words say the body, or the hands and feet, are cold to touch. */
export const saysColdBody = (text: string, said: Said = readSigns(text)): boolean => said.has('COLD_BODY');

// ---- The rules ------------------------------------------------------------------------------------------

const vomitedBlood = (said: Said) => said.near('VOMIT', 'BLOOD', 8) || said.near('FROM_MOUTH', 'BLOOD', 4) || (said.has('COFFEE_VOMIT') && said.has('VOMIT'));

/** Shivering in the cold, muscles after the gym, a leg that jumps on falling asleep: not a fit. */
const ORDINARY_SHAKING = /\b(?:gym|exercise|workout|kasrat|cold weather|shivering|thand (?:se|ki|me)|sardi (?:se|ki|me)|(?:fall|falling|fell) asleep)\b|(?:ठंड|सर्दी|कसरत) (?:से|की|में)/;
/** A swelling, a rash or tiredness of the next morning is not a sudden reaction. */
const NEXT_DAY = /\b(?:yesterday|last night|(?:raat|kal)\b.*\b(?:subah|aaj)|no sleep|sleepless|neend nahi)\b|(?:रात|कल).*(?:सुबह|आज)/;

/** Pregnant, said in so many words or as a count of months that is not of a job or a period. */
export const saysPregnant = (said: Said): boolean =>
  said.has('PREGNANT') || (said.has('MONTH_COUNT') && !said.near('MONTH_COUNT', 'OTHER_MONTH', 3) && !said.mentions('PERIOD'));

/** "Was feeding well till yesterday" says nothing of today. */
const FED_BEFORE = /\b(?:was|were|till|until|earlier|usually|before|used to|yesterday|pehle|pahle|kal|tha|thi)\b|(?:पहले|कल|था|थी|थे)(?![\u0900-\u097F])/;

/** A baby or child who takes no feed, unless another feed goes well: "no bottle, but drinks from the breast". */
export const refusesFeed = (said: Said, text: string): boolean => said.has('REFUSES_FEED') && (!said.has('FED_WELL') || FED_BEFORE.test(text));

/** Something hot or burning came over a person. Tea and soup are hot unless they went on the floor. */
export function scalded(said: Said): boolean {
  const onSomeone = said.has('ON_SOMEONE') || said.near('SPILLED', ['LIMB', 'TRUNK', 'FACE', 'NECK', 'EYES'], 6);
  if (said.has('ON_FLOOR') && !onSomeone) return false;
  return said.near(['HOT_LIQUID', 'CORROSIVE'], 'SPILLED') || (onSomeone && said.near('DRINK_HOT', 'SPILLED'));
}

/** A burn or a cut that is itself called small. "My small son" and "a little while ago" are not. */
export const smallBurn = (said: Said): boolean => said.near('SMALL', ['BURN', 'BLISTERS'], 4);

/** The poison is what was swallowed: "washed with soap, then ate" is not. */
export const swallowedPoison = (said: Said): boolean =>
  said.near('POISON', 'SWALLOWED', 8) && (said.has('MIXED') || said.nearest('POISON', 'SWALLOWED', 'FOOD', 8));

/** Too many tablets. "All my tablets" counts too, unless they are the day's own, taken as told. */
export const manyTablets = (said: Said): boolean =>
  said.near('TOO_MANY', 'TABLETS', 4) ||
  (said.near('ALL_TABLETS', 'TABLETS', 4) && !((said.has('AS_TOLD') || said.has('FEELS_FINE')) && !said.has('AT_ONCE')));

const RULES: Record<string, Rule> = {
  'chest pain that is severe, crushing, spreading or sweaty': (said, { age }, text) => {
    if (said.near('CHEST', 'CRUSHING', 8)) return true;
    // Pain in the arm or jaw with sweating, unless it comes from work or play
    const sudden = said.has('SUDDEN') || (age !== undefined && age >= 40);
    if (sudden && said.near('ARM_JAW', 'PAIN', 4) && said.has('SWEAT') && !said.has('EXERTION', 'HOT_PLACE') && !/injection/.test(text)) return true;
    if (!said.near('CHEST', 'PAIN')) return false;
    if (said.has('SWEAT', 'UNBEARABLE', 'BREATHLESS', 'BREATH_TROUBLE', 'AIR_HUNGER') || said.near('CHEST', 'SPREADS', 10) || said.near('ARM_JAW', 'LIMP_LIMB', 4)) return true;
    return said.near('CHEST', 'SEVERE', 4) && said.near('SEVERE', 'PAIN', 1);
  },

  'severe trouble breathing': (said, person) => {
    if (said.near(['RIBS', 'CHEST'], 'PULLED_IN', 5) && (said.has('RIBS') || said.has('BREATH'))) return true;
    if (said.near('TRUNK', 'PULLED_IN', 4) && said.has('BREATH') && under(5, said, person)) return true;
    if (said.near('LIPS_TONGUE', 'BLUE', 5) || said.has('GONE_BLUE')) return true;
    if (said.has('INHALER_FAILS') && said.has('BREATH', 'BREATHLESS')) return true;
    if (said.has('NO_AIR')) return true;
    const short = said.has('BREATHLESS', 'BREATH_TROUBLE', 'AIR_HUNGER');
    if ((short || said.has('BREATH')) && said.has('CANT_TALK', 'CANT_LIE')) return true;
    if (short && said.near(['BREATHLESS', 'BREATH_TROUBLE'], 'SEVERE', 1)) return true;
    if (said.has('AIR_HUNGER') && said.has('SWEAT', 'SUDDEN', 'BREATHLESS', 'BREATH_TROUBLE', 'UNEASY')) return true;
    if (said.near('FACE', 'BLUE', 4) && said.has('BREATH')) return true;
    return said.near('FAST_BREATH', 'SEVERE', 1) && under(5, said, person) && said.has('ILL', 'LIMP', 'REFUSES_FEED');
  },

  'signs of a stroke': (said) => {
    const face = said.near('FACE', 'CROOKED') || said.has('DROOLING');
    const limb = said.near('LIMB', 'LIMP_LIMB', 5);
    const speech = said.has('SPEECH');
    const half = said.near('HALF_BODY', 'LIMP_LIMB', 5) && said.has('ONE_SIDED');
    if (said.near('FACE', 'CROOKED') && !said.has('SWOLLEN')) return true;
    if (half || [face, limb, speech].filter(Boolean).length >= 2) return true;
    if (speech) return said.has('SUDDEN', 'RECENT');
    return limb && said.has('SUDDEN') && said.near('LIMB', 'ONE_SIDED', 2);
  },

  'cannot be woken': (said, _person, text) =>
    said.has('WONT_WAKE') || (said.has('NOT_REPLYING') && said.has('TRIED_WAKING') && !/\b(?:phone|mobile|messages?|texts?|calls)\b|फोन/.test(text)),

  'a fit': (said, _person, text) => {
    if (said.has('FIT_NOW') || (said.has('ONE_NOW') && said.mentions('FIT_WORD'))) return true;
    if (said.has('EYES_ROLLED') && said.has('SHAKING', 'BODY_STIFF', 'FOAM', 'TEETH_CLENCHED', 'FEVERISH', 'WONT_WAKE', 'FELL')) return true;
    if (said.has('FOAM') && said.has('SHAKING', 'BODY_STIFF', 'FELL', 'FACE', 'SWALLOWED')) return true;
    if (said.has('TEETH_CLENCHED') && said.has('SHAKING', 'BODY_STIFF')) return true;
    if (said.near(['BODY', 'LIMB'], 'SHAKING') && said.has('WONT_WAKE', 'NOT_REPLYING', 'FOAM')) return true;
    if (ORDINARY_SHAKING.test(text)) return false;
    if (said.near('SHAKING', 'BODY_STIFF', 8) && !said.has('NECK')) return true;
    return said.near(['BODY', 'LIMB'], 'JERKING') || (said.near(['BODY', 'LIMB'], 'SHAKING') && said.has('BODY_STIFF'));
  },

  // Forgetting a name is common in age: it is red only when it is new, or comes with an illness.
  'new confusion, or confusion with illness': (said, { age }) => {
    if (!said.has('CONFUSED', 'CONFUSED_CLEAR')) return false;
    if (said.has('SUDDEN', 'ILL', 'HOT_BODY', 'FEVERISH', 'VERY_SLEEPY')) return true;
    const older = age !== undefined && age >= 60;
    return said.has('CONFUSED_CLEAR') ? older || said.has('RECENT') : older && said.has('RECENT');
  },

  'vomiting blood, or black stools with weakness': (said) => {
    if (vomitedBlood(said)) return true;
    const unwell = said.has('WEAK_PALE', 'FAINT');
    if (said.near('VOMIT', 'RED_DARK', 7)) return unwell || said.has('BLACK_STOOL');
    return said.has('BLACK_STOOL') && unwell;
  },

  'heavy bleeding': (said) => {
    if (said.near('BLOOD', 'WONT_STOP') || said.near('BLOOD', 'POURING', 3)) return true;
    if (said.near('BLOOD', 'MUCH', 3) && !said.near('SMALL', 'BLOOD', 2) && !said.near('BLOOD', 'BLOOD_COUNT', 3)) return true;
    if (said.has('BLOOD') && said.has('STILL') && said.has('PRESSED', 'POURING', 'LONG_TIME')) return true;
    return said.has('DEEP_WOUND') && said.has('BLOOD');
  },

  'a stab in the body or neck': (said) => said.near(['KNIFE', 'DEEP_WOUND'], ['TRUNK', 'NECK'], 4),

  'a snake bite': (said) => {
    if (said.has('SNAKE') && said.has('BITE')) return true;
    const harmless = said.has('INSECT', 'BITING_ANIMAL');
    if (said.has('SNAKE_LIKE') && said.has('BITE', 'FANG_MARKS') && !harmless) return true;
    if (!said.has('BITE')) return said.has('FANG_MARKS') && said.near('LIMB', 'SWOLLEN') && !harmless;
    // The animal was not seen: two marks, or a swelling that makes the person ill
    if (said.has('FANG_MARKS') && !harmless) return true;
    return said.near('LIMB', 'SWOLLEN') && said.has('VERY_SLEEPY', 'VOMIT', 'FAINT', 'BREATHLESS', 'BREATH_TROUBLE', 'VISION');
  },

  'swallowed a poison': swallowedPoison,

  'swallowed too many tablets': (said, person) => {
    if (!said.has('SWALLOWED')) return false;
    if (person.age !== undefined && person.age < 12 && said.near('ADULTS_TABLETS', 'SWALLOWED', 6)) return true;
    return manyTablets(said) && (said.near('TABLETS', 'SWALLOWED', 6) || under(5, said, person));
  },

  'dangerous heat': (said) => {
    // A body that is very hot and dry, or goes down, needs no word for the sun.
    if (said.has('HOT_BODY') && said.has('NO_SWEAT', 'NOT_REPLYING', 'WONT_WAKE')) return true;
    const failing = said.has('CONFUSED', 'CONFUSED_CLEAR', 'FELL', 'COLLAPSE', 'NO_SWEAT', 'WONT_WAKE', 'NOT_REPLYING');
    if (said.has('HEATSTROKE') && failing) return true;
    if (said.has('HOT_PLACE') && (said.has('CONFUSED', 'CONFUSED_CLEAR') || (said.has('NO_SWEAT') && said.has('FELL', 'COLLAPSE')))) return true;
    return said.has('HOT_PLACE', 'HEATSTROKE', 'EXERTION') && said.has('HOT_BODY', 'FEVERISH') && (failing || said.has('FAINT'));
  },

  'a severe allergic reaction': (said, _person, text) => {
    const breath = said.has('BREATH_TROUBLE', 'BREATHLESS', 'NO_AIR', 'CANT_SWALLOW');
    const trigger = said.has('TRIGGER');
    const minor = said.has('MINOR_SWELLING_CAUSE');
    if (said.near('LIPS_TONGUE', 'SWOLLEN') && (!minor || breath)) return true;
    if (said.near('LIPS_TONGUE', 'PUFFY') && trigger && !minor) return true;
    if (said.near('THROAT', 'CLOSING', 4)) return true;
    if (said.near('THROAT', ['SWOLLEN', 'TIGHT'], 5) && (trigger || breath)) return true;
    if (said.has('CANT_SWALLOW') && said.has('VOICE_CHANGED') && trigger) return true;
    if (said.near('FACE', 'SWOLLEN') && (trigger || said.has('ALLERGY')) && !minor) return true;
    if (said.near('EYES', 'SWOLLEN') && trigger && !minor && !NEXT_DAY.test(text)) return true;
    if (!said.has('HIVES') || !(trigger || said.has('ALLERGY'))) return false;
    return breath || said.has('FAINT', 'VOICE_CHANGED') || (said.has('STUNG') && said.has('ALL_OVER') && said.has('UNEASY', 'VOMIT', 'SWEAT'));
  },

  'bleeding in pregnancy': (said) => saysPregnant(said) && said.has('BLOOD', 'SPOTTING', 'PADS_SOAKED'),

  'severe headache or changed sight in pregnancy': (said) =>
    saysPregnant(said) &&
    (said.has('VISION', 'HEADACHE_BAD') || (said.has('HEADACHE') && (said.has('UNBEARABLE') || said.near('HEADACHE', 'SEVERE', 2)))),

  'a small child who cannot drink or keep anything down': (said, person, text) => {
    const refuses = refusesFeed(said, text);
    if (under(1, said, person) && (refuses || said.has('CANT_DRINK'))) return person.age !== undefined || said.has('BABY');
    if (!under(5, said, person)) return false;
    return said.has('CANT_DRINK', 'VOMITS_ALL') || (refuses && said.has('LIMP', 'VERY_SLEEPY'));
  },

  'a child drying out': (said, person, text) => {
    if (!said.has('DIARRHOEA', 'VOMIT') || !under(12, said, person)) return false;
    if (said.has('SUNKEN_EYES', 'NO_URINE', 'LIMP', 'CANT_DRINK', 'SKIN_PINCH')) return true;
    return said.count('NO_TEARS', 'DRY_MOUTH', 'VERY_SLEEPY', 'LESS_FEED') + (refusesFeed(said, text) ? 1 : 0) >= 2;
  },

  'a large, deep or dangerous burn': (said, { age }) => {
    if (said.near('EYES', 'CORROSIVE', 6) && said.has('EYE_HIT', 'SPILLED')) return true;
    const spilled = scalded(said);
    const burnt = said.has('BURN') || (said.has('DEEP_BURN') && said.has('FIRE', 'HOT_LIQUID'));
    if (!burnt && !spilled && !(said.has('ON_FIRE') && said.has('LIMB', 'TRUNK', 'FACE'))) return false;
    // Under two, any burn or scald; in anyone, a burn on the face or neck, a big one, or a deep one.
    if (age !== undefined && age < 2) return true;
    if (said.has('DEEP_BURN')) return true;
    const burning = ['BURN', 'HOT_LIQUID', 'DRINK_HOT', 'CORROSIVE', 'SPILLED', 'ON_FIRE'] as const;
    // "hot tea burnt my tongue" is not a burnt face
    const drinkingBurn = said.has('MOUTH_FROM_FOOD', 'HOT_DRINK') && !spilled && !said.has('FIRE') && !said.has('BABY');
    if (said.near(['FACE', 'NECK', 'EYES'], burning, 8) && !drinkingBurn) return true;
    if (smallBurn(said)) return false;
    if (said.near('TRUNK', burning, 8) || said.has('ON_FIRE')) return true;
    if (said.has('BLISTERS') && (spilled || (age !== undefined && age < 12))) return true;
    return said.near('LARGE', ['LIMB', 'BURN'], 3);
  },

  'fever or a cold body in a young baby': (said, person, text) =>
    saysYoungBaby(said, text, person) && (saysFever(text, said) || saysColdBody(text, said)),

  'a head injury with a danger sign': (said) => {
    const danger = said.has('VERY_SLEEPY', 'CONFUSED', 'CONFUSED_CLEAR', 'ODD_BEHAVIOUR', 'WONT_WAKE', 'VOMIT', 'FIT_NOW', 'CLEAR_FLUID', 'VISION', 'SPEECH');
    if (said.has('HEAD_HIT', 'ACCIDENT') && danger) return true;
    return said.has('HEAD_HIT', 'ACCIDENT') && said.near('EAR_NOSE', 'BLOOD', 5) && !said.near('SMALL', ['BLOOD', 'EAR_NOSE'], 2);
  },

  'low sugar with drowsiness or confusion': (said) =>
    said.has('LOW_SUGAR') && said.has('CONFUSED', 'CONFUSED_CLEAR', 'VERY_SLEEPY', 'FAINT', 'SWEAT', 'SHAKING'),

  'drowning or strangling': (said) => said.has('DROWNING'),
};

/** The names of the emergency signs the text clearly describes; empty when there is none. */
export function emergenciesIn(text: string, person: Person = {}, said: Said = readSigns(text)): string[] {
  const plain = withPlainFigures(text);
  return Object.keys(RULES).filter((sign) => RULES[sign](said, person, plain));
}

/** An insect at the wrist, a slip in the kitchen or at play: a hurt that was not meant. */
const BY_ACCIDENT = /machh?a|macch|keed|kutt|mosquito|insect|\b(?:dog|khel|khana|kitchen|cook|galti|accident|halk|thod|roti|gir)|मच्छर|कीड़|कुत्त|खेल|खाना|गलती|हल्क|थोड़/;

/**
 * The words speak of ending or seriously hurting oneself. A goodbye, a wish for "after me", or the
 * fear of leaving someone alone is not enough by itself, but two of them together are.
 */
export function saysSelfHarm(text: string): boolean {
  const said = readSigns(text);
  if (said.has('SELF_HARM')) return true;
  if (said.has('SELF_HURT') && !BY_ACCIDENT.test(withPlainFigures(text))) return true;
  return said.count('FAREWELL', 'GIVEN_AWAY', 'GONE_SOON', 'CANT_GO_ON', 'AFTER_ME', 'LEFT_ALONE') >= 2;
}
