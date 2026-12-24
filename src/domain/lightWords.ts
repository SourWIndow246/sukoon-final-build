// The words for each traffic light, in one place so Home, History, a person's page, the care chat
// and the doctor's PDF never say different things. A light is always named in words as well as colour.

import { pick } from '../i18n/say';
import type { Lang, Light } from './types';

/**
 * The name of each light: "Care at home", "Watch closely", "Urgent". It describes how a check-in went
 * and gives no order, because it also stands beside check-ins from weeks ago. `null` is a check-in
 * that was never finished, so it has no light.
 */
export function lightLabel(light: Light | null, lang: Lang): string {
  switch (light) {
    case 'green':
      return pick(lang, 'Care at home', 'घर पर देखभाल', 'Ghar par dekhbhal');
    case 'yellow':
      return pick(lang, 'Watch closely', 'नज़र रखें', 'Nazar rakhein');
    case 'red':
      return pick(lang, 'Urgent', 'तुरंत मदद की ज़रूरत', 'Turant madad ki zaroorat');
    case null:
      return pick(lang, 'Not finished', 'पूरा नहीं हुआ', 'Poora nahi hua');
  }
}

/** What to do, said plainly. It is the line beside the lit lamp. */
export function lightHeadline(light: Light, lang: Lang): string {
  switch (light) {
    case 'green':
      // Says what was found, not that the person is fine: green is never an all-clear.
      return pick(
        lang,
        'No danger sign in your answers. Keep watching.',
        'जवाबों में ख़तरे का कोई संकेत नहीं। तबीयत देखते रहें।',
        'Jawabon mein khatre ka koi sanket nahi. Tabiyat dekhte rahein.',
      );
    case 'yellow':
      return lightLabel('yellow', lang);
    case 'red':
      return pick(lang, 'Go to hospital now', 'अभी अस्पताल जाएँ', 'Abhi hospital jaayein');
  }
}
