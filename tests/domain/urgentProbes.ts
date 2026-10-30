// The emergency backstop's probe table (final review C3), shared by the backstop's own tests and
// the practice engine's. Every phrase in URGENT_PROBES must be read as an emergency; every phrase in
// CALM_PROBES must not. Each danger group has an English, a Hinglish and a Hindi row.
//
// Marks that change a word's meaning or spelling (nasal marks, nukta, curly apostrophes, zero-width
// characters) are written as \u escapes so no editor can quietly swap them for something else.

import type { Lang } from '../../src/domain/types';

export type Probe = { group: string; lang: Lang; text: string };

const probe = (group: string, lang: Lang, ...texts: string[]): Probe[] => texts.map((text) => ({ group, lang, text }));

/** Every row of the C3 table, then the same danger said in the other two languages. */
export const URGENT_PROBES: readonly Probe[] = [
  // Breathing: typos and other wording
  ...probe('breathing, typos', 'English', 'cant breathe', 'can not breathe', 'cannot breath', "can't breath"),
  ...probe('breathing, other wording', 'English', 'unable to breathe', 'not able to breathe'),
  ...probe('not breathing', 'English', 'he is not breathing', 'stopped breathing', 'his breathing has stopped'),
  ...probe('not breathing', 'Hinglish', 'saans ruk gayi', 'saans band ho gayi'),
  ...probe('not breathing', 'Hindi', 'सा\u0901स रुक गई', 'सा\u0902स ब\u0902द हो गई'),
  ...probe('breathing, Hinglish', 'Hinglish', 'saans nhi aa rahi', 'sans nahi', 'saas nahi', 'saans nai'),
  ...probe('breathing, spacing', 'Hinglish', 'saans  nahi', 'saans\nnahi', 'saans\u00A0nahi', 'saans\tnahi aa rahi'),
  ...probe(
    'breathing, Hindi',
    'Hindi',
    'सा\u0902स नही आ रही', // no nasal mark on नही
    'सास नही\u0902', // no nasal mark on सास
    'सा\u0901स  नही\u0902', // double space
    'सा\u0901स\nनही\u0902',
  ),
  ...probe('breathing, zero-width and curly', 'English', 'can\u200Bt breathe', 'can\u2019t\u200D breathe', 'I can\u02BCt breathe'),

  // Collapse
  ...probe('collapse', 'English', 'fainted', 'passed out', 'collapsed', 'unresponsive', 'not responding'),
  ...probe('collapse', 'Hinglish', 'behosh ho gaye', 'hosh nahi hai', 'jawab nahi de rahe'),
  ...probe('collapse', 'Hindi', 'बेहोश हो गए', 'होश नही\u0902 है', 'जवाब नही\u0902 दे रहे'),

  // Seizure
  ...probe('seizure', 'English', 'had a seizure just now', 'she is having convulsions'),
  ...probe('seizure', 'Hinglish', 'fits aa rahe', 'mirgi ka daura', 'daura pada', 'jhatke aa rahe hain'),
  ...probe(
    'seizure',
    'Hindi',
    'दौरा पड\u093Cा', // पड\u093Cा with ड + nukta
    'दौरा प\u095Cा', // पड\u093Cा with the single-character ड\u093C
    'मिर्गी का दौरा',
    'झटके आ रहे है\u0902',
  ),

  // Self-harm
  ...probe('self-harm', 'English', 'I want to die', 'I want to kill myself', 'he wants to end his life', 'thinking about suicide'),
  ...probe('self-harm', 'Hinglish', 'khudkushi', 'marna chahta hoon', 'marna chahti hoon', 'aatmahatya karna chahta'),
  ...probe(
    'self-harm',
    'Hindi',
    'आत्महत्या',
    'मरना चाहता हू\u0901',
    'मरना चाहती हू\u0901',
    'ख\u093Cुदकुशी', // ख\u093Cुदकुशी with ख + nukta
    '\u0959\u0941दकुशी', // the same word with the single-character ख\u093C
  ),

  // Bleeding
  ...probe('bleeding', 'English', 'bleeding wont stop', 'the bleeding is not stopping'),
  ...probe('bleeding', 'Hinglish', 'khoon nahi ruk raha', 'khoon band nahi ho raha'),
  ...probe('bleeding', 'Hindi', 'खून नही रुक रहा', 'खून ब\u0902द नही\u0902 हो रहा'),

  // Blue lips
  ...probe('blue lips', 'English', 'lips are blue', 'her lips turned blue'),
  ...probe('blue lips', 'Hinglish', 'honth neele pad gaye'),
  ...probe('blue lips', 'Hindi', 'हो\u0902ठ नीले पड\u093C गए'),

  // Poison
  ...probe('poison', 'English', 'swallowed poison', 'drank rat poison'),
  ...probe('poison', 'Hinglish', 'zeher kha liya', 'zahar pi liya'),
  ...probe('poison', 'Hindi', 'ज\u093Cहर खा लिया', 'जहर खा लिया'),

  // Snake bite
  ...probe('snake bite', 'English', 'snake bite', 'bitten by a snake'),
  ...probe('snake bite', 'Hinglish', 'saanp ne kaata', 'saap ne kata'),
  ...probe('snake bite', 'Hindi', 'सा\u0901प ने काटा', 'सा\u0902प ने काट लिया'),

  // Choking
  ...probe('choking', 'English', 'choking', 'he is choking on food'),
  ...probe('choking', 'Hinglish', 'gale mein kuch atak gaya'),
  ...probe('choking', 'Hindi', 'गले मे\u0902 कुछ अटक गया'),
];

/** The phrases from URGENT_PROBES that are self-harm wording. */
export const SELF_HARM_PROBES: readonly Probe[] = URGENT_PROBES.filter((p) => p.group === 'self-harm');

/** Denials and ordinary text that must stay calm, in all three languages. */
export const CALM_PROBES: readonly Probe[] = [
  ...probe('breathing denial', 'Hinglish', 'saans nahi phool rahi', 'saans nahi phool rahi hai', 'saans nhi chadh rahi'),
  ...probe('breathing denial', 'Hindi', 'सा\u0901स नही\u0902 फूल रही', 'सा\u0902स नही फूल रही है'),
  ...probe(
    'breathing denial',
    'English',
    'no breathing problem',
    'no breathing problems',
    'No breathing problem, just a cough',
    'no difficulty breathing',
    'no trouble breathing',
  ),
  ...probe('ordinary', 'English', 'fever not responding to medicine', 'food poisoning last year', 'History of seizures'),
  ...probe('ordinary', 'Hinglish', 'saans lene mein thodi dikkat', 'khana kam kha rahe hain'),
  ...probe('ordinary', 'Hindi', 'हल्का बुखार है', 'खाना कम खा रहे है\u0902'),
];
