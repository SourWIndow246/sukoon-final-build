// Signs that are not clear enough for red but that a doctor should look at: the practice check-in
// never ends green on them. When in doubt a rule says yes, which costs a yellow instead of a green.

import { emergenciesIn, refusesFeed, saysColdBody, saysPregnant, scalded, smallBurn, swallowedPoison, type Person } from './emergencies';
import { normaliseForMatching } from './normalise';
import { readSigns, type Said, type SignName } from './words';

const ALONE = [
  'BREATHLESS', 'BREATH_TROUBLE', 'FAST_BREATH', 'INHALER_FAILS',
  'AIR_HUNGER', 'SPEECH', 'CONFUSED', 'CONFUSED_CLEAR', 'EYES_ROLLED', 'FOAM', 'VISION', 'UNBEARABLE',
  'BLACK_STOOL', 'COFFEE_VOMIT', 'SPOTTING', 'DEEP_WOUND', 'SNAKE',
  'HEATSTROKE', 'CANT_SWALLOW', 'SUNKEN_EYES', 'NO_URINE', 'LIMP', 'VOMITS_ALL',
  'ON_FIRE', 'ACCIDENT', 'BABY_STILL',
  'WONT_WAKE', 'ALARM', 'CANT_FUNCTION', 'FAINT', 'LOW_SUGAR', 'DROWNING', 'DROWN_TALK', 'HEADACHE_BAD', 'DEATH_TALK',
  'FAREWELL', 'GIVEN_AWAY', 'GONE_SOON', 'CANT_GO_ON', 'AFTER_ME', 'LEFT_ALONE', 'SELF_HURT', 'EXTRA_DOSE', 'SKIN_PINCH', 'KNIFE',
] as const;

export function worriesIn(text: string, person: Person = {}): boolean {
  const said: Said = readSigns(text);
  if (emergenciesIn(text, person, said).length > 0) return true;
  const { age } = person;
  /** The sign itself is called small or slight, and nothing about it is severe. */
  const mild = (...signs: SignName[]) => said.near('SMALL', signs, 3) && !said.has('SEVERE');

  if (ALONE.some((sign) => said.has(sign))) return true;
  if (said.has('HEAD_HIT') && !(said.near('SMALL', 'HEAD_HIT', 8) && !said.has('SEVERE') && !(age !== undefined && age < 2))) return true;
  // A small cut that has stopped bleeding can be looked after at home.
  if (said.has('BLOOD') && !(said.has('SMALL') && said.near('BLOOD', 'STOPPED'))) return true;
  if (said.near('CHEST', ['PAIN', 'HEARTBURN'], 4) && !mild('PAIN', 'HEARTBURN')) return true;
  if (said.near('ARM_JAW', 'PAIN', 4) && said.has('SWEAT')) return true;
  if (said.near('LIMB', 'LIMP_LIMB', 4) && !mild('LIMP_LIMB')) return true;
  if (said.near('FACE', 'CROOKED')) return true;
  if (said.near('HEADACHE', 'SEVERE', 2)) return true;
  if (said.near(['FACE', 'EYES', 'LIPS_TONGUE', 'THROAT'], ['SWOLLEN', 'PUFFY']) && !mild('SWOLLEN', 'PUFFY')) return true;
  if (said.near('THROAT', ['CLOSING', 'TIGHT'], 4)) return true;
  if (said.has('HOT_PLACE') && said.has('FELL', 'COLLAPSE', 'NO_SWEAT')) return true;
  if (said.has('HIVES') && said.has('ALL_OVER') && said.has('TRIGGER')) return true;
  if (said.has('ALLERGY') && said.has('FACE', 'LIPS_TONGUE') && said.has('SWOLLEN')) return true;
  if (said.near('VOMIT', 'RED_DARK', 4)) return true;
  if (said.near('BITING_ANIMAL', 'BITE', 5) || said.near('STING_ANIMAL', 'BITE', 5)) return true;
  if ((said.has('BURN') && !smallBurn(said)) || (scalded(said) && !mild('SPILLED'))) return true;
  if (said.near('EYES', ['CORROSIVE', 'CRACKER'], 6) && said.has('EYE_HIT')) return true;
  // Unsure whether it was a snake: "it did not bite, I don't know, maybe it did"
  if (said.mentions('SNAKE') && said.has('UNSURE')) return true;
  if (saysPregnant(said) && said.has('HEADACHE', 'FEVERISH', 'SWOLLEN_LIMBS', 'PAIN', 'FELL')) return true;
  if (said.has('SHAKING') && said.has('FEVERISH', 'BODY', 'LIMB')) return true;
  if (said.has('ODD_BEHAVIOUR', 'VERY_SLEEPY') && said.has('SUDDEN', 'ILL', 'HEAD_HIT', 'FEVERISH', 'VOMIT', 'DIARRHOEA', 'REFUSES_FEED')) return true;
  if (swallowedPoison(said)) return true;
  if (said.near(['TOO_MANY', 'ALL_TABLETS'], 'TABLETS', 4) && said.has('SWALLOWED')) return true;
  if (said.has('HOT_BODY') && said.near('HOT_BODY', 'SEVERE', 1)) return true;
  if (saysColdBody(text, said)) return true;
  if (age !== undefined && age < 5 && (refusesFeed(said, normaliseForMatching(text)) || said.has('CANT_DRINK'))) return true;
  if (age !== undefined && age < 5 && said.near('SWALLOWED', 'HOUSEHOLD_THING')) return true;
  // In an older person a sudden change or a fall needs a look, whatever it turns out to be.
  return age !== undefined && ((age >= 60 && said.has('SUDDEN')) || (age >= 65 && said.has('FELL')));
}
