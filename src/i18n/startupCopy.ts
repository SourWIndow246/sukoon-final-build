// What the root layout itself says: the page shown when the app could not open, and the note after an
// old database had to be set aside.

import type { Lang } from '../domain/types';
import { say } from './say';

export const couldNotOpen = (lang: Lang) =>
  say(lang, 'Something went wrong opening Sukoon.', 'सुकून खोलने में कुछ गड़बड़ हुई।', 'Sukoon kholne mein kuch gadbad hui.');

export const openAgain = (lang: Lang) => say(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein');

export const logOut = (lang: Lang) => say(lang, 'Log out', 'लॉग आउट करें', 'Log out karein');

export const startedFresh = (lang: Lang) =>
  say(
    lang,
    "We couldn't open old data on this phone, so Sukoon started fresh.",
    'इस फ़ोन का पुराना डेटा नहीं खुल पाया, इसलिए सुकून नए सिरे से शुरू हुआ है।',
    'Is phone ka purana data nahi khul paya, isliye Sukoon naye sire se shuru hua hai.',
  );
