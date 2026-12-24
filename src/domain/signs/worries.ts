// Signs that are not clear enough for red but that a doctor should look at: the practice check-in
// never ends green on them. When in doubt a rule says yes, which costs a yellow instead of a green.

import { emergenciesIn, saysColdBody, type Person } from './emergencies';
import { readSigns, type Said } from './words';

const ALONE = [
  'BREATHLESS', 'BREATH_TROUBLE', 'FAST_BREATH', 'INHALER_FAILS',
  'SPEECH', 'CONFUSED', 'EYES_ROLLED', 'FOAM', 'VISION', 'UNBEARABLE',
  'BLACK_STOOL', 'COFFEE_VOMIT', 'SPOTTING', 'DEEP_WOUND', 'SNAKE',
  'HEATSTROKE', 'CANT_SWALLOW', 'SUNKEN_EYES', 'NO_URINE', 'LIMP', 'VOMITS_ALL',
  'ON_FIRE', 'ACCIDENT', 'BABY_STILL',
  'WONT_WAKE', 'ALARM', 'CANT_FUNCTION', 'FAINT', 'LOW_SUGAR', 'DROWNING', 'HEADACHE_BAD', 'DEATH_TALK',
] as const;

export function worriesIn(text: string, person: Person = {}): boolean {
  const said: Said = readSigns(text);
  if (emergenciesIn(text, person, said).length > 0) return true;
  const { age } = person;
  const small = said.has('SMALL');
  const mild = small && !said.has('SEVERE');

  if (ALONE.some((sign) => said.has(sign))) return true;
  if (said.has('HEAD_HIT') && !mild) return true;
  // A small cut that has stopped bleeding can be looked after at home.
  if (said.has('BLOOD') && !(small && said.near('BLOOD', 'STOPPED'))) return true;
  if (said.near('CHEST', ['PAIN', 'HEARTBURN'], 4) && !mild) return true;
  if (said.near('LIMB', 'LIMP_LIMB', 4) && !mild) return true;
  if (said.near('FACE', 'CROOKED')) return true;
  if (said.near('HEADACHE', 'SEVERE', 2)) return true;
  if (said.near(['FACE', 'EYES', 'LIPS_TONGUE', 'THROAT'], 'SWOLLEN') && !mild) return true;
  if (said.near('THROAT', 'CLOSING', 4)) return true;
  if (said.has('ALLERGY') && said.has('FACE', 'LIPS_TONGUE') && said.has('SWOLLEN')) return true;
  if (said.near('VOMIT', 'RED_DARK', 4)) return true;
  if (said.near('BITING_ANIMAL', 'BITE', 5) || said.near('STING_ANIMAL', 'BITE', 5)) return true;
  if ((said.has('BURN') || said.near(['HOT_LIQUID', 'CORROSIVE'], 'SPILLED')) && !small) return true;
  if (said.has('PREGNANT') && said.has('HEADACHE', 'FEVERISH', 'SWOLLEN_LIMBS', 'PAIN', 'FELL')) return true;
  if (said.has('SHAKING') && said.has('FEVERISH', 'BODY', 'LIMB')) return true;
  if (said.has('ODD_BEHAVIOUR', 'VERY_SLEEPY') && said.has('SUDDEN', 'ILL', 'HEAD_HIT', 'FEVERISH', 'VOMIT', 'DIARRHOEA', 'REFUSES_FEED')) return true;
  if (said.has('POISON') && said.has('SWALLOWED')) return true;
  if (said.near('TOO_MANY', 'TABLETS', 4) && said.has('SWALLOWED')) return true;
  if (said.has('HOT_BODY') && said.near('HOT_BODY', 'SEVERE', 1)) return true;
  if (saysColdBody(text, said)) return true;
  if (age !== undefined && age < 5 && said.has('REFUSES_FEED', 'CANT_DRINK')) return true;
  if (age !== undefined && age < 5 && said.near('SWALLOWED', 'HOUSEHOLD_THING')) return true;
  // In an older person a sudden change or a fall needs a look, whatever it turns out to be.
  return age !== undefined && ((age >= 60 && said.has('SUDDEN')) || (age >= 65 && said.has('FELL')));
}
