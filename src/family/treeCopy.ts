// The words of the Family tab and the family tree. They say what is noted, never what may happen.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

/** "Vinod", "Vinod and Kamla", "Isha, Aarav and Tara"; past `most` names, "Isha, Aarav and 4 more". */
export function names(list: readonly string[], lang: Lang, most = Infinity): string {
  const and = say(lang, 'and', 'और', 'aur');
  if (list.length > most) {
    const rest = list.length - (most - 1);
    return `${list.slice(0, most - 1).join(', ')} ${and} ${say(lang, `${rest} more`, `${rest} अन्य`, `${rest} anya`)}`;
  }
  if (list.length < 2) return list.join('');
  return `${list.slice(0, -1).join(', ')} ${and} ${list[list.length - 1]}`;
}

/** In a sentence, how many people are named before the rest are counted. */
export const MOST_NAMES = 4;

export const treeCopy = (lang: Lang) => ({
  title: say(lang, 'Our family', 'हमारा परिवार', 'Hamara parivaar'),
  size: (people: number, generations: number) => {
    const who = say(lang, people === 1 ? '1 person' : `${people} people`, people === 1 ? '1 व्यक्ति' : `${people} लोग`, people === 1 ? '1 vyakti' : `${people} log`);
    if (generations < 2) return who;
    return `${who}, ${say(lang, `${generations} generations`, `${generations} पीढ़ियाँ`, `${generations} peedhiyan`)}`;
  },
  add: say(lang, 'Add', 'जोड़ें', 'Jodein'),
  addMember: say(lang, 'Add a family member', 'परिवार का सदस्य जोड़ें', 'Parivaar ka sadasya jodein'),
  back: say(lang, 'Back', 'वापस', 'Wapas'),
  tree: say(lang, 'Tree', 'पेड़', 'Ped'),
  list: say(lang, 'List', 'सूची', 'List'),

  bigger: say(lang, 'Bigger', 'बड़ा करें', 'Bada karein'),
  smaller: say(lang, 'Smaller', 'छोटा करें', 'Chhota karein'),
  whole: say(lang, 'Show the whole tree', 'पूरा पेड़ दिखाएँ', 'Poora ped dikhayein'),
  findMe: say(lang, 'Find me', 'मुझे दिखाएँ', 'Mujhe dikhayein'),

  you: say(lang, 'You', 'आप', 'Aap'),
  inMemory: say(lang, 'In our memory', 'हमारी यादों में', 'Hamari yaadon mein'),
  notLinked: say(lang, 'Not linked yet', 'अभी जुड़े नहीं हैं', 'Abhi jude nahi hain'),

  // Nobody yet
  emptyTitle: say(lang, 'Every family tree starts with one leaf', 'हर परिवार का पेड़ एक पत्ते से शुरू होता है', 'Har parivaar ka ped ek patte se shuru hota hai'),
  empty: say(
    lang,
    'Add yourself or someone you look after. Each person becomes a leaf, and their records stay on this phone.',
    'खुद को, या जिनका आप ध्यान रखते हैं उन्हें जोड़ें। हर व्यक्ति एक पत्ता बनता है, और उनकी जानकारी इसी फ़ोन पर रहती है।',
    'Khud ko, ya jinka aap dhyan rakhte hain unhe jodein. Har vyakti ek patta banta hai, aur unki jaankari isi phone par rehti hai.',
  ),
  addFirst: say(lang, 'Add your first family member', 'परिवार का पहला सदस्य जोड़ें', 'Parivaar ka pehla sadasya jodein'),

  // Could not be read
  failed: say(lang, 'We could not open your family list.', 'परिवार की सूची नहीं खुल पाई।', 'Parivaar ki list nahi khul payi.'),
  retry: say(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein'),

  stale: say(
    lang,
    'We could not read your family again. This may be out of date.',
    'परिवार की जानकारी दोबारा नहीं खुल पाई। यह पुरानी हो सकती है।',
    'Parivaar ki jaankari dobara nahi khul payi. Yeh purani ho sakti hai.',
  ),

  // Under the tree
  alone: (name: string) =>
    say(
      lang,
      `Tap ${name} to add a parent, a partner or a child.`,
      `माता-पिता, जीवनसाथी या बच्चा जोड़ने के लिए ${name} पर टैप करें।`,
      `Mata-pita, jeevansathi ya bachcha jodne ke liye ${name} par tap karein.`,
    ),
  nobodyLinked: say(
    lang,
    'To join people, tap someone, then Edit, and pick their parents or partner.',
    'लोगों को जोड़ने के लिए किसी पर टैप करें, फिर “बदलें” दबाकर उनके माता-पिता या जीवनसाथी चुनें।',
    'Logon ko jodne ke liye kisi par tap karein, phir "Badlein" dabakar unke mata-pita ya jeevansathi chunein.',
  ),
  pickCondition: say(lang, 'Tap one to see who it is noted for.', 'किसके लिए दर्ज है, यह देखने के लिए टैप करें।', 'Kiske liye darj hai, yeh dekhne ke liye tap karein.'),
  noted: (condition: string, has: readonly string[], family: readonly string[]) => {
    const [who, line] = [names(has, lang, MOST_NAMES), names(family, lang, MOST_NAMES)];
    const first = say(lang, `${condition} is noted for ${who}.`, `${condition} ${who} के लिए दर्ज है।`, `${condition} ${who} ke liye darj hai.`);
    const second = say(
      lang,
      `${has.length > 0 ? 'It' : condition} is in the family of ${line}.`,
      `${has.length > 0 ? 'यह' : condition} ${line} के परिवार में है।`,
      `${has.length > 0 ? 'Yeh' : condition} ${line} ke parivaar mein hai.`,
    );
    return [has.length > 0 && first, family.length > 0 && second].filter((s) => s !== false).join(' ');
  },
  tellDoctor: say(lang, 'Tell your doctor about family history.', 'परिवार की सेहत का इतिहास डॉक्टर को बताएँ।', 'Parivaar ki sehat ka itihas doctor ko batayein.'),
  inFamily: say(lang, 'In the family', 'परिवार में', 'Parivaar mein'),
  hasIt: say(lang, 'Has it', 'इन्हें है', 'Inhe hai'),
  lit: (name: string) => say(lang, `${name} and relatives`, `${name} और रिश्तेदार`, `${name} aur rishtedaar`),
  showAll: say(lang, 'Show everyone', 'सबको दिखाएँ', 'Sabko dikhayein'),

  // Read out on a person
  personHint: say(lang, 'Shows what you can do for them.', 'इनके लिए क्या कर सकते हैं, यह दिखाता है।', 'Inke liye kya kar sakte hain, yeh dikhata hai.'),

  // Sentences about one person
  childOf: (parents: readonly string[]) => {
    const who = names(parents, lang);
    return say(lang, `Child of ${who}`, `${who} की संतान`, `${who} ki santaan`);
  },
  stepChildOf: (parents: readonly string[]) => {
    const who = names(parents, lang);
    return say(lang, `Step or adoptive parent: ${who}`, `सौतेले या गोद लेने वाले माता-पिता: ${who}`, `Sautele ya god lene wale mata-pita: ${who}`);
  },
  partner: (partners: readonly string[]) => {
    const who = names(partners, lang);
    return say(lang, `Partner: ${who}`, `जीवनसाथी: ${who}`, `Jeevansathi: ${who}`);
  },
  siblings: (people: readonly string[]) => {
    const who = names(people, lang);
    return say(lang, `Brothers and sisters: ${who}`, `भाई-बहन: ${who}`, `Bhai-behen: ${who}`);
  },
  parentOf: (children: readonly string[], other: readonly string[]) => {
    const [who, mate] = [names(children, lang), names(other, lang)];
    if (other.length === 0) return say(lang, `Parent of ${who}`, `बच्चे: ${who}`, `Bachche: ${who}`);
    return say(lang, `Parent of ${who}, with ${mate}`, `${mate} के साथ बच्चे: ${who}`, `${mate} ke saath bachche: ${who}`);
  },
  stepParentOf: (children: readonly string[]) => {
    const who = names(children, lang);
    return say(lang, `Step or adoptive parent of ${who}`, `सौतेले या गोद लिए बच्चे: ${who}`, `Sautele ya god liye bachche: ${who}`);
  },
  has: (conditions: readonly string[]) => {
    const what = names(conditions, lang);
    return say(lang, `Has ${what}`, `सेहत में दर्ज: ${what}`, `Sehat mein darj: ${what}`);
  },
  familyHas: (conditions: readonly string[]) => {
    const what = names(conditions, lang);
    return say(lang, `Noted in their family: ${what}`, `इनके परिवार में दर्ज: ${what}`, `Inke parivaar mein darj: ${what}`);
  },
  noLinks: say(lang, 'Not linked to anyone yet', 'अभी किसी से जुड़े नहीं हैं', 'Abhi kisi se jude nahi hain'),

  // The list
  generation: (fromYou: number) => {
    if (fromYou === -3) return say(lang, 'Great-grandparents’ generation', 'परदादा-परदादी की पीढ़ी', 'Pardada-pardadi ki peedhi');
    if (fromYou === -2) return say(lang, 'Grandparents’ generation', 'दादा-दादी, नाना-नानी की पीढ़ी', 'Dada-dadi, nana-nani ki peedhi');
    if (fromYou === -1) return say(lang, 'Parents’ generation', 'माता-पिता की पीढ़ी', 'Mata-pita ki peedhi');
    if (fromYou === 0) return say(lang, 'Your generation', 'आपकी पीढ़ी', 'Aapki peedhi');
    if (fromYou === 1) return say(lang, 'Children’s generation', 'बच्चों की पीढ़ी', 'Bachchon ki peedhi');
    if (fromYou === 2) return say(lang, 'Grandchildren’s generation', 'नाती-पोतों की पीढ़ी', 'Naati-poton ki peedhi');
    const n = Math.abs(fromYou);
    return fromYou < 0
      ? say(lang, `${n} generations before you`, `आपसे ${n} पीढ़ी पहले`, `Aapse ${n} peedhi pehle`)
      : say(lang, `${n} generations after you`, `आपसे ${n} पीढ़ी बाद`, `Aapse ${n} peedhi baad`);
  },
  nth: (n: number, last: boolean) => {
    if (n === 0) return say(lang, 'Eldest generation', 'सबसे बड़ी पीढ़ी', 'Sabse badi peedhi');
    if (last) return say(lang, 'Youngest generation', 'सबसे छोटी पीढ़ी', 'Sabse chhoti peedhi');
    return say(lang, `Generation ${n + 1}`, `पीढ़ी ${n + 1}`, `Peedhi ${n + 1}`);
  },
  familyOf: (name: string) => say(lang, `${name}’s family`, `${name} का परिवार`, `${name} ka parivaar`),

  // The sheet for one person
  openPage: say(lang, 'Open page', 'पेज खोलें', 'Page kholein'),
  edit: say(lang, 'Edit', 'बदलें', 'Badlein'),
  addRelative: say(lang, 'Add a relative', 'रिश्तेदार जोड़ें', 'Rishtedaar jodein'),
  parent: say(lang, 'Parent', 'माता या पिता', 'Mata ya pita'),
  partnerLink: say(lang, 'Partner', 'जीवनसाथी', 'Jeevansathi'),
  sibling: say(lang, 'Brother or sister', 'भाई या बहन', 'Bhai ya behen'),
  child: say(lang, 'Child', 'बच्चा', 'Bachcha'),
  addFor: (link: string, name: string) => say(lang, `Add for ${name}: ${link}`, `${name} के लिए जोड़ें: ${link}`, `${name} ke liye jodein: ${link}`),
  parentFirst: say(
    lang,
    'Add a parent first. Brothers and sisters are joined through their parents.',
    'पहले माता या पिता को जोड़ें। भाई-बहन उन्हीं से जुड़ते हैं।',
    'Pehle mata ya pita ko jodein. Bhai-behen unhi se judte hain.',
  ),
  parentsFull: say(lang, 'All parents are added.', 'सभी माता-पिता जुड़ चुके हैं।', 'Sabhi mata-pita jud chuke hain.'),
  whoIsYou: say(
    lang,
    'Tap your own face, then “This is me”.',
    'अपने चेहरे पर टैप करें, फिर “यह मैं हूँ” दबाएँ।',
    'Apne chehre par tap karein, phir "Yeh main hoon" dabayein.',
  ),
  thisIsMe: say(lang, 'This is me', 'यह मैं हूँ', 'Yeh main hoon'),
  nowYou: say(lang, 'The tree now opens at you.', 'अब पेड़ आपसे शुरू होकर खुलेगा।', 'Ab ped aapse khulega.'),
  notSaved: say(lang, "Couldn't save that. Please try again.", 'सेव नहीं हो पाया। फिर से कोशिश करें।', 'Save nahi ho paya. Phir se koshish karein.'),

  // Taking someone out
  remove: say(lang, 'Remove from family', 'परिवार से हटाएँ', 'Parivaar se hatayein'),
  removeTitle: (name: string) => say(lang, `Remove ${name}?`, `${name} को हटाएँ?`, `${name} ko hatayein?`),
  removeWhat: (checkins: number, prescriptions: number) => {
    const c = say(lang, checkins === 1 ? '1 check-in' : `${checkins} check-ins`, `${checkins} बातचीत`, `${checkins} baatcheet`);
    const p = say(
      lang,
      prescriptions === 1 ? '1 prescription with its photo' : `${prescriptions} prescriptions with their photos`,
      `फ़ोटो समेत ${prescriptions} ${prescriptions === 1 ? 'पर्ची' : 'पर्चियाँ'}`,
      `photo samet ${prescriptions} ${prescriptions === 1 ? 'parchi' : 'parchiyan'}`,
    );
    const page = say(lang, 'their page', 'उनका पेज', 'unka page');
    const alone = checkins === 0 && prescriptions === 0;
    const what = names([page, ...(checkins > 0 ? [c] : []), ...(prescriptions > 0 ? [p] : [])], lang);
    return say(
      lang,
      `This deletes ${what} from this phone. It cannot be undone.`,
      `इस फ़ोन से ${what} ${alone ? 'हट जाएगा। यह' : 'हट जाएँगे। ये'} वापस नहीं ${alone ? 'आएगा' : 'आएँगे'}।`,
      `Is phone se ${what} ${alone ? 'hat jayega. Yeh' : 'hat jayenge. Ye'} wapas nahi ${alone ? 'aayega' : 'aayenge'}.`,
    );
  },
  /** When how much they have could not be read. */
  removeAll: say(
    lang,
    'This deletes their page and all their check-ins, prescriptions and photos from this phone. It cannot be undone.',
    'इस फ़ोन से उनका पेज और उनकी सारी बातचीत, पर्चियाँ और फ़ोटो हट जाएँगे। ये वापस नहीं आएँगे।',
    'Is phone se unka page aur unki saari baatcheet, parchiyan aur photo hat jayenge. Ye wapas nahi aayenge.',
  ),
  historyLost: (name: string, relatives: readonly string[]) => {
    const who = names(relatives, lang, MOST_NAMES);
    return say(
      lang,
      `${name}’s family history will no longer include ${who}.`,
      `${name} के परिवार की सेहत के इतिहास में ${who} नहीं रहेंगे।`,
      `${name} ke parivaar ki sehat ke itihas mein ${who} nahi rahenge.`,
    );
  },
  diedTitle: say(lang, 'Have they passed away?', 'क्या वे अब नहीं रहे?', 'Kya ve ab nahi rahe?'),
  diedKeep: say(lang, 'Keep them in our memory', 'हमारी यादों में रखें', 'Hamari yaadon mein rakhein'),
  /** The person form says the same under its own "In our memory". */
  diedWhat: say(
    lang,
    'They stay in the tree and in family history. No check-ins are offered for them.',
    'वे पेड़ में और परिवार की सेहत के इतिहास में बने रहेंगे। उनके लिए बातचीत शुरू करने को नहीं कहा जाएगा।',
    'Ve ped mein aur parivaar ki sehat ke itihas mein bane rahenge. Unke liye baatcheet shuru karne ko nahi kaha jayega.',
  ),
  kept: (name: string) => say(lang, `${name} stays in the tree, in our memory.`, `${name} हमारी यादों में, पेड़ पर बने रहेंगे।`, `${name} hamari yaadon mein, ped par bane rahenge.`),
  deleteWord: say(lang, 'DELETE', 'हटाएँ', 'HATAO'),
  typeWord: say(lang, 'Type DELETE to remove them', 'हटाने के लिए “हटाएँ” लिखें', 'Hatane ke liye HATAO likhein'),
  yesRemove: say(lang, 'Yes, remove', 'हाँ, हटाएँ', 'Haan, hatayein'),
  noRemove: say(lang, 'No, go back', 'नहीं, रहने दें', 'Nahi, rehne dein'),
  removed: (name: string) => say(lang, `${name} removed`, `${name} को हटा दिया`, `${name} ko hata diya`),
  removeFailed: (name: string) =>
    say(lang, `Could not remove ${name}. Please try again.`, `${name} को हटा नहीं पाए। फिर से कोशिश करें।`, `${name} ko hata nahi paye. Phir se koshish karein.`),
});

export type TreeCopy = ReturnType<typeof treeCopy>;

/** Hindi typed with or without its dots and with either nasal sign is the same word. */
const bare = (word: string) => word.normalize('NFC').replace(/[\s\u093C]/g, '').replace(/\u0901/g, '\u0902').toUpperCase();

/** Whether the word that confirms a removal was typed. The English one always counts. */
export function isRemoveWord(typed: string, lang: Lang): boolean {
  return [treeCopy(lang).deleteWord, 'DELETE'].some((word) => bare(word) === bare(typed));
}

