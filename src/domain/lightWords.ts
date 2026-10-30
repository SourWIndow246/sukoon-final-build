// The words for each traffic light, in one place so Home, the member dashboard and the care chat
// never say different things. A light is always named in words as well as colour.

import { pick } from './language';
import type { Lang, Light } from './types';

/**
 * The short word for how a check-in went: "Care at home", "Observe", "Urgent". `null` is a
 * check-in that was never finished, so it has no light.
 */
export function lightLabel(light: Light | null, lang: Lang): string {
  switch (light) {
    case 'green':
      return pick(lang, 'Care at home', 'घर पर देखभाल', 'Ghar par dekhbhal');
    case 'yellow':
      return pick(lang, 'Observe', 'ध्यान रखें', 'Dhyan rakhein');
    case 'red':
      return pick(lang, 'Urgent', 'तुरंत', 'Turant');
    case null:
      return pick(lang, 'Not finished', 'पूरा नहीं हुआ', 'Poora nahi hua');
  }
}

/** What to do, said plainly. It is the line beside the lit lamp. */
export function lightHeadline(light: Light, lang: Lang): string {
  switch (light) {
    case 'green':
      return pick(lang, 'Stay at home and care', 'घर पर रहें और देखभाल करें', 'Ghar par rahein aur dekhbhal karein');
    case 'yellow':
      return pick(lang, 'Watch closely', 'ध्यान से नज़र रखें', 'Dhyan se nazar rakhein');
    case 'red':
      return pick(lang, 'Go to hospital now', 'अभी अस्पताल जाएँ', 'Abhi hospital jaayein');
  }
}
