// The words both forms share: leaving, and what to do when something stops them being saved.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const formCopy = (lang: Lang) => ({
  close: say(lang, 'Close', 'बंद करें', 'Band karein'),
  /** Above Save, when it could not be pressed for real yet. */
  fixAbove: say(lang, 'Please check what is marked above.', 'ऊपर जहाँ निशान है, उसे ठीक करें।', 'Upar jahan nishaan hai, use theek karein.'),
  leaveTitle: say(lang, 'Leave without saving?', 'बिना सेव किए बंद करें?', 'Bina save kiye band karein?'),
  leaveWhat: say(
    lang,
    'What you have filled in here will be lost.',
    'यहाँ जो भरा है, वह चला जाएगा।',
    'Yahan jo bhara hai, woh chala jayega.',
  ),
  keepEditing: say(lang, 'Keep editing', 'भरना जारी रखें', 'Bharna jaari rakhein'),
  leave: say(lang, 'Leave without saving', 'बिना सेव किए बंद करें', 'Bina save kiye band karein'),
});
