// The words of the form that adds or changes a person, in the app's language.

import type { Lang } from '../domain/types';
import { treeCopy } from '../family/treeCopy';
import { say } from '../i18n/say';
import type { RelativeLink } from './relations';

/** Said on a new person's form for whom, and how, they are being added. */
const besideWhom = (lang: Lang, link: RelativeLink, names: readonly string[]) => {
  const tree = treeCopy(lang);
  switch (link) {
    case 'child':
      return tree.childOf(names);
    case 'partner':
      return tree.partner(names);
    case 'sibling':
      return say(lang, `Brother or sister of ${names[0]}`, `${names[0]} के भाई या बहन`, `${names[0]} ke bhai ya behen`);
    case 'parent':
      return say(lang, `Parent of ${names[0]}`, `${names[0]} के माता या पिता`, `${names[0]} ke mata ya pita`);
  }
};

export const memberCopy = (lang: Lang) => ({
  add: say(lang, 'Add a family member', 'परिवार का सदस्य जोड़ें', 'Parivaar ka sadasya jodein'),
  addLead: say(lang, 'A little about your loved one', 'अपनों के बारे में थोड़ा सा', 'Apnon ke baare mein thoda sa'),
  edit: (name: string) => say(lang, `Edit ${name}`, `${name} की जानकारी बदलें`, `${name} ki jaankari badlein`),
  beside: (link: RelativeLink, names: readonly string[]) => besideWhom(lang, link, names),
  step: (n: number) => say(lang, `Step ${n} of 2`, `चरण ${n}/2`, `Step ${n}/2`),
  needed: say(
    lang,
    'Only the name and age are needed. You can add the rest later.',
    'सिर्फ़ नाम और उम्र ज़रूरी है। बाकी बाद में भी जोड़ सकते हैं।',
    'Sirf naam aur umar zaroori hai. Baaki baad mein bhi jod sakte hain.',
  ),
  save: say(lang, 'Save', 'सेव करें', 'Save karein'),
  next: say(lang, 'Next', 'आगे', 'Aage'),
  back: say(lang, 'Back', 'वापस', 'Wapas'),
  added: (name: string) => say(lang, `${name} added`, `${name} को जोड़ दिया`, `${name} ko jod diya`),
  saved: say(lang, 'Saved', 'सेव हो गया', 'Save ho gaya'),
  saveFailed: say(
    lang,
    'We could not save. Please try again.',
    'सेव नहीं हो पाया। फिर से कोशिश करें।',
    'Save nahi ho paya. Phir se koshish karein.',
  ),

  // Who they are
  name: say(lang, 'Name', 'नाम', 'Naam'),
  age: say(lang, 'Age', 'उम्र', 'Umar'),
  livedTo: say(lang, 'Age they lived to, if you know', 'कितनी उम्र पाई, अगर पता हो', 'Kitni umar payi, agar pata ho'),
  ageMode: {
    years: say(lang, 'Years', 'साल', 'Saal'),
    months: say(lang, 'Months (a baby)', 'महीने (छोटा बच्चा)', 'Mahine (chhota bachcha)'),
    birth: say(lang, 'Birth date', 'जन्म की तारीख़', 'Janam ki tareekh'),
  },
  inYears: say(lang, 'In years', 'साल में', 'Saal mein'),
  inMonths: say(lang, 'In months', 'महीनों में', 'Mahinon mein'),
  birthHint: say(lang, 'The year alone is enough.', 'सिर्फ़ साल भी चलेगा।', 'Sirf saal bhi chalega.'),
  birthLeftOut: say(
    lang,
    'The birth date you filled in says a different age, so it will not be saved.',
    'भरी हुई जन्म की तारीख़ से उम्र अलग निकलती है, इसलिए वह तारीख़ सेव नहीं होगी।',
    'Bhari hui janam ki tareekh se umar alag nikalti hai, isliye woh tareekh save nahi hogi.',
  ),
  day: say(lang, 'Day', 'दिन', 'Din'),
  month: say(lang, 'Month', 'महीना', 'Mahina'),
  year: say(lang, 'Year', 'साल', 'Saal'),
  memory: say(lang, 'If they have passed away', 'अगर वे अब नहीं रहे', 'Agar ve ab nahi rahe'),
  memoryHint: say(
    lang,
    'They stay in the tree and in family history. No check-ins are offered for them.',
    'वे पेड़ में और परिवार के इतिहास में बने रहेंगे। उनके लिए बातचीत शुरू करने को नहीं कहा जाएगा।',
    'Ve ped mein aur parivaar ke itihas mein bane rahenge. Unke liye baatcheet shuru karne ko nahi kaha jayega.',
  ),
  gender: say(lang, 'Gender', 'लिंग', 'Gender'),
  relation: say(lang, 'Relation to you', 'आपसे रिश्ता', 'Aapse rishta'),
  relationOwn: say(lang, 'Or type it yourself', 'या खुद लिखें', 'Ya khud likhein'),
  moreRelations: say(lang, 'More relations', 'और रिश्ते', 'Aur rishte'),
  kind: say(lang, 'Sukoon will ask questions meant for:', 'सुकून इनके हिसाब से सवाल पूछेगा:', 'Sukoon inke hisaab se sawaal poochhega:'),
  toAdult: say(lang, 'Change to adult', 'बड़ों वाले सवाल पूछें', 'Badon wale sawaal poochhein'),
  toChild: say(lang, 'Change to child', 'बच्चों वाले सवाल पूछें', 'Bachchon wale sawaal poochhein'),

  // Their face
  changeFace: say(lang, 'Change the face', 'चेहरा बदलें', 'Chehra badlein'),
  chooseFace: say(lang, 'Choose a face', 'चेहरा चुनें', 'Chehra chunein'),
  facesFit: say(lang, 'For their age', 'इनकी उम्र के', 'Inki umar ke'),
  facesOther: say(lang, 'Other faces', 'और चेहरे', 'Aur chehre'),

  // Their family
  parents: say(lang, 'Parents', 'माता-पिता', 'Mata-pita'),
  parentsHint: say(
    lang,
    'This draws the family tree. Only parents by birth pass on family history.',
    'इसी से परिवार का पेड़ बनता है। परिवार की सेहत का इतिहास सिर्फ़ जन्म देने वाले माता-पिता से जुड़ता है।',
    'Isi se parivaar ka ped banta hai. Parivaar ki sehat ka itihas sirf janam dene wale mata-pita se judta hai.',
  ),
  addParent: say(lang, 'Choose a parent', 'माता या पिता चुनें', 'Mata ya pita chunein'),
  birth: say(lang, 'By birth', 'जन्म से', 'Janam se'),
  stepKind: say(lang, 'Step or adoptive', 'सौतेले या गोद लेने वाले', 'Sautele ya god lene wale'),
  howRelated: say(lang, 'How are they a parent?', 'वे माता-पिता कैसे हैं?', 'Ve mata-pita kaise hain?'),
  parentsFull: say(
    lang,
    'That is the most there can be. Tap one to take it off.',
    'इससे ज़्यादा नहीं चुन सकते। हटाने के लिए किसी पर टैप करें।',
    'Isse zyada nahi chun sakte. Hatane ke liye kisi par tap karein.',
  ),
  elderToo: (elder: string, younger: string) =>
    say(
      lang,
      `${elder} is ${younger}’s own parent. Are both of them parents here?`,
      `${elder} तो ${younger} के माता या पिता हैं। क्या यहाँ दोनों ही माता-पिता हैं?`,
      `${elder} toh ${younger} ke mata ya pita hain. Kya yahan dono hi mata-pita hain?`,
    ),
  partner: say(lang, 'Husband, wife or partner', 'पति, पत्नी या जीवनसाथी', 'Pati, patni ya jeevansathi'),
  addPartner: say(lang, 'Choose a partner', 'जीवनसाथी चुनें', 'Jeevansathi chunein'),
  take: (name: string) => say(lang, `Remove ${name}`, `${name} को हटाएँ`, `${name} ko hatayein`),
  search: say(lang, 'Search by name', 'नाम से खोजें', 'Naam se khojein'),
  nobodyFound: say(lang, 'Nobody by that name', 'इस नाम का कोई नहीं मिला', 'Is naam ka koi nahi mila'),
  likely: say(lang, 'Most likely', 'शायद ये', 'Shayad ye'),
  everyoneElse: say(lang, 'Everyone else', 'बाकी सब', 'Baaki sab'),
  showMore: say(lang, 'Show more', 'और दिखाएँ', 'Aur dikhayein'),
  done: say(lang, 'Done', 'हो गया', 'Ho gaya'),
  nobodyYet: say(
    lang,
    'No one else is in Sukoon yet. Add them first, then choose them here.',
    'सुकून में अभी और कोई नहीं है। पहले उन्हें जोड़ें, फिर यहाँ चुनें।',
    'Sukoon mein abhi aur koi nahi hai. Pehle unhe jodein, phir yahan chunein.',
  ),
  nobodyFits: say(
    lang,
    'Nobody added so far can be chosen here. Add the person first.',
    'अब तक जुड़े लोगों में से यहाँ कोई नहीं चुना जा सकता। पहले उस व्यक्ति को जोड़ें।',
    'Ab tak jude logon mein se yahan koi nahi chuna ja sakta. Pehle us vyakti ko jodein.',
  ),

  // Their health
  health: say(lang, 'Health', 'सेहत', 'Sehat'),
  healthLead: say(
    lang,
    'All of it is optional. A doctor asks for these first.',
    'यह सब ज़रूरी नहीं है। डॉक्टर सबसे पहले यही पूछते हैं।',
    'Yeh sab zaroori nahi hai. Doctor sabse pehle yahi poochhte hain.',
  ),
  allergies: say(lang, 'Allergies', 'एलर्जी', 'Allergy'),
  conditions: say(lang, 'Health conditions', 'बीमारियाँ', 'Bimariyan'),
  medicines: say(lang, 'Medicines they take', 'जो दवाएँ लेते हैं', 'Jo dawaiyan lete hain'),
  medicinesHint: say(lang, 'Copy the names from the strip or the prescription.', 'नाम पत्ते या पर्ची से देखकर लिखें।', 'Naam patte ya parchi se dekhkar likhein.'),
  blood: say(lang, 'Blood group', 'ब्लड ग्रुप', 'Blood group'),
  dontKnow: say(lang, 'Don’t know', 'पता नहीं', 'Pata nahi'),
  runs: say(lang, 'Runs in the family', 'परिवार में चली आ रही बीमारियाँ', 'Parivaar mein chali aa rahi bimariyan'),
  runsHint: say(
    lang,
    'Tap any that their parents, brothers or sisters have.',
    'माता-पिता या भाई-बहन को जो हों, उन पर टैप करें।',
    'Mata-pita ya bhai-behen ko jo hon, un par tap karein.',
  ),
  more: say(lang, 'More details', 'और जानकारी', 'Aur jaankari'),
  moreHint: say(lang, 'Height, weight and vaccines', 'लंबाई, वज़न और टीके', 'Lambai, wazan aur teeke'),
  height: say(lang, 'Height (cm)', 'लंबाई (सेमी)', 'Lambai (cm)'),
  weight: say(lang, 'Weight (kg)', 'वज़न (किलो)', 'Wazan (kg)'),
  vaccines: say(lang, 'Vaccination notes', 'टीकों की जानकारी', 'Teekon ki jaankari'),
});

export type MemberCopy = ReturnType<typeof memberCopy>;
