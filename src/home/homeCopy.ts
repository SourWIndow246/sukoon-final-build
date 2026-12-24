// The words Home says itself. What it shares with the Care chat tab and with History comes from theirs, so
// the same thing never has two names.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const whoToday = (lang: Lang) =>
  say(lang, 'Who is not feeling well today?', 'आज किसकी तबीयत ठीक नहीं है?', 'Aaj kiski tabiyat theek nahi hai?');

/** The last leaf on the branch, when there are more people than there is room for. */
export const allOfThem = (count: number, lang: Lang) => say(lang, `All ${count}`, `सभी ${count}`, `Sabhi ${count}`);
/** The same said in full, for a screen reader and for large text. */
export const everyoneInFamily = (count: number, lang: Lang) =>
  say(lang, `Everyone in the family, ${count} people`, `परिवार के सभी ${count} लोग`, `Parivaar ke sabhi ${count} log`);
export const showsEveryone = (lang: Lang) =>
  say(lang, 'Shows everyone to choose from', 'चुनने के लिए सबको दिखाता है', 'Chunne ke liye sabko dikhata hai');
/** Under the empty leaf beside a small family. */
export const add = (lang: Lang) => say(lang, 'Add', 'जोड़ें', 'Jodein');

export const recentTitle = (lang: Lang) => say(lang, 'Recent check-ins', 'हाल की बातचीत', 'Haal ki baatcheet');
/** For a check-in in which nobody has yet said what is wrong. */
export const noComplaint = (lang: Lang) => say(lang, 'Check-in', 'बातचीत', 'Baatcheet');
export const allCheckins = (lang: Lang) => say(lang, 'See all check-ins', 'सारी बातचीत देखें', 'Saari baatcheet dekhein');

// The first day, before anyone is added.
export const firstDayTitle = (lang: Lang) =>
  say(lang, 'Every family tree starts with one leaf', 'हर परिवार का पेड़ एक पत्ते से शुरू होता है', 'Har parivaar ka ped ek patte se shuru hota hai');
export const firstDayBody = (lang: Lang) =>
  say(
    lang,
    'Add yourself or someone you look after. When they are unwell, Sukoon asks a few simple questions and helps you see what to do next.',
    'खुद को या जिनका ध्यान रखते हैं, उन्हें जोड़ें। तबीयत ठीक न हो, तो सुकून कुछ आसान सवाल पूछेगा और आगे क्या करना है, यह समझने में मदद करेगा।',
    'Khud ko ya jinka dhyan rakhte hain, unhe jodein. Tabiyat theek na ho, toh Sukoon kuch aasaan sawaal poochhega aur aage kya karna hai, yeh samajhne mein madad karega.',
  );
export const addFirst = (lang: Lang) =>
  say(lang, 'Add your first family member', 'परिवार का पहला सदस्य जोड़ें', 'Parivaar ka pehla sadasya jodein');

export const homeDidNotOpen = (lang: Lang) =>
  say(
    lang,
    'Your family and check-ins could not be loaded.',
    'आपका परिवार और बातचीत नहीं खुल पाए।',
    'Aapka parivaar aur baatcheet nahi khul paye.',
  );

/** The sun and moon beside the name. */
export const switchLook = (to: 'dark' | 'light', lang: Lang) =>
  to === 'light'
    ? say(lang, 'Switch to light look', 'हल्के रंग में बदलें', 'Halke rang mein badlein')
    : say(lang, 'Switch to dark look', 'गहरे रंग में बदलें', 'Gehre rang mein badlein');
