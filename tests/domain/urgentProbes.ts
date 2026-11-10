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

  // Found by the 10 Nov 2026 emulator test: clear dangers that a practice check-in could end green on.

  // Heart attack, and chest pain with sweating said in Hinglish or Hindi
  ...probe('heart', 'English', 'I think he is having a heart attack', 'heart attack', 'chest pain and sweating a lot'),
  ...probe(
    'heart',
    'Hinglish',
    'papa ko heart attack aaya hai',
    'dil ka daura',
    'seene mein tez dard hai aur paseena aa raha hai',
    'bahut pasina aa raha hai aur chhati mein dard hai',
  ),
  ...probe('heart', 'Hindi', 'हार्ट अटैक आया है', 'दिल का दौरा', 'सीने में तेज़ दर्द है और पसीना आ रहा है'),

  // Stroke signs
  ...probe('stroke', 'English', 'he is having a stroke', 'his face is drooping and speech is slurred', 'slurred speech since morning'),
  ...probe(
    'stroke',
    'Hinglish',
    'lakwa maar gaya',
    'stroke aaya hai',
    'muh tedha ho gaya hai aur bol nahi pa rahe',
    'ek taraf ka haath pair kaam nahi kar raha',
  ),
  ...probe('stroke', 'Hindi', 'लकवा मार गया', 'मुँह टेढ़ा हो गया है', 'मुंह टेढा हो गया'),

  // Breathing: other strong wording, a baby gone blue, a swelling tongue or throat
  ...probe('breathing, gasping', 'English', 'he is gasping for air', 'throat is swelling after eating peanuts', 'her tongue is swollen'),
  ...probe(
    'breathing, strong wording',
    'Hinglish',
    'saans lene mein bahut takleef ho rahi hai',
    'saans bahut zyada phool rahi hai',
    'dum ghut raha hai',
  ),
  ...probe('breathing, strong wording', 'Hindi', 'दम घुट रहा है', 'साँस लेने में बहुत तकलीफ़ हो रही है'),
  ...probe('blue lips', 'English', 'the baby has turned blue'),
  ...probe('blue lips', 'Hinglish', 'baby neela pad gaya hai'),
  ...probe('blue lips', 'Hindi', 'बच्चा नीला पड़ गया'),

  // Blood in vomit, and a lot of blood
  ...probe('vomiting blood', 'English', 'vomiting blood', 'blood in vomit since morning', 'he is coughing up blood'),
  ...probe('vomiting blood', 'Hinglish', 'khoon ki ulti hui hai', 'ulti mein khoon aaya'),
  ...probe('vomiting blood', 'Hindi', 'खून की उल्टी हुई है', 'उल्टी में ख़ून आया'),
  ...probe('bleeding', 'Hinglish', 'bahut khoon aa raha hai', 'latrine mein bahut khoon aa raha hai'),
  ...probe('bleeding', 'Hindi', 'बहुत खून आ रहा है'),

  // Seizure and collapse: other wording
  ...probe('seizure', 'Hinglish', 'seizure ho raha hai'),
  ...probe('collapse', 'Hinglish', 'aankhen nahi khol raha', 'uth nahi raha hai, hila rahe hain phir bhi'),
  ...probe('collapse', 'Hindi', 'आँखें नहीं खोल रहा'),

  // Overdose, and household poisons
  ...probe('overdose', 'English', 'overdose', 'took too many tablets', 'she swallowed a lot of sleeping pills'),
  ...probe('overdose', 'Hinglish', 'usne neend ki bahut saari goliyan kha li', 'bahut saari goli kha li'),
  ...probe('overdose', 'Hindi', 'बहुत सारी गोलियाँ खा लीं', 'ओवरडोज़'),
  ...probe('poison', 'English', 'the child drank kerosene', 'swallowed toilet cleaner'),
  ...probe('poison', 'Hinglish', 'phenyl pi liya', 'bachche ne kerosene pi liya', 'mitti ka tel pi gaya'),
  ...probe('poison', 'Hindi', 'फिनाइल पी लिया', 'मिट्टी का तेल पी लिया'),

  // Electric shock
  ...probe('electric shock', 'English', 'he got an electric shock', 'electrocuted'),
  ...probe('electric shock', 'Hinglish', 'current lag gaya', 'electric shock laga hai', 'bijli ka jhatka laga'),
  ...probe('electric shock', 'Hindi', 'करंट लग गया', 'बिजली का झटका लगा'),

  // Serious injury: a fall from a height, a head injury with vomiting, a bad burn
  ...probe('serious injury', 'English', 'he fell from the roof', 'head injury and now vomiting', 'severely burned'),
  ...probe(
    'serious injury',
    'Hinglish',
    'chhat se gir gaya',
    'sir par gehri chot lagi hai aur ulti ho rahi hai',
    'bahut zyada jal gaya hai',
  ),
  ...probe('serious injury', 'Hindi', 'छत से गिर गया', 'सिर पर चोट लगी है और उल्टी हो रही है', 'बहुत ज़्यादा जल गया है'),

  // Self-harm: other wording
  ...probe('self-harm', 'English', 'i want to end it all'),
  ...probe('self-harm', 'Hinglish', 'ab jeene ka mann nahi karta', 'mujhe mar jana hai'),
  ...probe('self-harm', 'Hindi', 'जीने का मन नहीं करता', 'मुझे मर जाना है'),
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

  // Denials, history and everyday wording next to the dangers added on 10 Nov 2026
  ...probe(
    'new dangers, denied or history',
    'English',
    'no heart attack',
    'it was not a heart attack',
    'he had a heart attack 2 years ago',
    'history of heart attack',
    'not an overdose',
    'he fell from the bed',
    'small burn on the finger',
    'acidity after eating',
    'face is swollen from a tooth',
    'blood test tomorrow',
  ),
  ...probe(
    'new dangers, denied or history',
    'Hinglish',
    'heart attack nahi hai',
    '2 saal pehle heart attack aaya tha',
    'lakwa nahi hai',
    'neend ki goli khayi phir bhi neend nahi aayi',
    'ek goli kha li',
    'gale mein soojan hai',
    'haath neela pad gaya chot se',
    'khoon ki jaanch karani hai',
    'ulti hui hai',
    'seene mein halka dard hai',
    'pasina aa raha hai garmi se',
    'current bill zyada aaya',
  ),
  ...probe('new dangers, denied or history', 'Hindi', 'हार्ट अटैक नहीं है', 'उल्टी हुई है', 'पसीना आ रहा है'),
  ...probe('ordinary', 'Hindi', 'हल्का बुखार है', 'खाना कम खा रहे है\u0902'),
];
