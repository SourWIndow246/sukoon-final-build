// Keeps the smart chat from guessing at a diagnosis. Sukoon says how worried to be and what to do
// next; it never says what the illness is, not even "likely viral". The instruction tells the model so,
// and this takes out the guesses that slip through, without asking the model again.
//
// A name is kept when the family brought it: a condition saved for the person ("asthma"), or a word
// they typed themselves. A red result stays red whatever is taken out of it, and a line that says to
// ring 112 or 108 is never touched.
// Loaded by the Deno function and by Jest, so it has NO imports and uses no Deno APIs.

type Lang = 'English' | 'Hindi' | 'Hinglish';
type Result = {
  light: 'green' | 'yellow' | 'red';
  heading: string;
  reasons: string[];
  doNow: string[];
  watchFor: string[];
  howToWatch: string[];
  doctor: string;
};
type Turn = { message: string; options: string[]; done: boolean; result?: Result };
type Request = {
  lang: Lang;
  profile: { conditions: string[]; allergies: string[]; familyFlags: string[] };
  transcript: { role: 'user' | 'assistant'; text: string }[];
};

/**
 * Lower case, with the Hindi marks that are typed in more than one way made the same: the dot under a
 * letter goes and a chandrabindu becomes an anusvara. The names below are written the same way.
 */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\u093c/g, '').replace(/\u0901/g, '\u0902').toLowerCase();
}

// Each illness once: how it is written in English and Hinglish, then in Hindi. All its spellings count
// as one name, so "दमा" saved for a person lets the chat say "asthma".
const ILLNESSES: readonly (readonly [latin: string, hindi: string])[] = [
  ['viral|virus|vayral', 'वायरल|वायरस'],
  ['bacteria|bacterial', 'बैक्टीरिया|बैक्टीरियल'],
  ['infections?|infected|sankraman', 'इन्फेक्शन|इंफेक्शन|संक्रमण'],
  ['flu|influenza', 'फ्लू|इन्फ्लुएंजा'],
  [String.raw`(?:common|mild|simple|ordinary|seasonal|head) cold|a cold(?=\s*(?:$|[.,;!?]|and\b|or\b|that\b))`, 'कॉमन कोल्ड'],
  [String.raw`covid(?:[ -]?19)?|corona(?:virus)?`, 'कोविड|कोरोना'],
  ['dengue', 'डेंगू|डेंगी'],
  ['malaria', 'मलेरिया'],
  ['typhoid', 'टाइफाइड|टायफाइड|टाइफॉइड'],
  ['chikungunya', 'चिकनगुनिया'],
  ['pneumonia|nimoniya|nimonia', 'निमोनिया|न्यूमोनिया'],
  ['asthma|dama', 'अस्थमा|दमा'],
  ['tb|tuberculosis', 'टीबी|तपेदिक'],
  ['sinus', 'साइनस'],
  ['tonsils?', 'टॉन्सिल|टॉन्सिल्स'],
  [String.raw`(?!itis\b)[a-z]{3,}itis`, 'मेनिनजाइटिस|गैस्ट्राइटिस|हेपेटाइटिस|ब्रोंकाइटिस'],
  [String.raw`gastric|gastro|stomach (?:flu|bug)|food poisoning`, 'गैस्ट्रिक|फूड पॉइजनिंग|फूड प्वाइजनिंग'],
  [String.raw`acidity|(?:acid )?reflux|indigestion|badhazmi|gas (?:pain|problem|trouble)|gas (?:ki|ke) (?:wajah|vajah|karan)`, 'एसिडिटी|बदहजमी|अपच|गैस की वजह|गैस के कारण'],
  ['ulcers?', 'अल्सर'],
  ['appendix', 'अपेंडिक्स|अपेंडिसाइटिस'],
  [String.raw`(?:kidney|gall ?bladder|gall) ?stones?|gallstones?|pathri`, 'पथरी'],
  ['uti', 'यूटीआई'],
  ['jaundice|piliya', 'पीलिया'],
  ['migraines?', 'माइग्रेन'],
  ['heart ?attack|cardiac arrest|angina|dil ka daura', 'हार्ट अटैक|दिल का दौरा|एंजाइना'],
  ['stroke|lakwa', 'स्ट्रोक|लकवा'],
  ['heat ?stroke|heat exhaustion|loo lag(?:na|ne|i|ti|gayi)?', 'हीट स्ट्रोक|लू लगना|लू लगने|लू लगी|लू लग'],
  ['allergy|allergies|allergic|anaphylaxis|anaphylactic', 'एलर्जी|एलर्जिक'],
  ['diabetes|diabetic', 'डायबिटीज|मधुमेह'],
  ['hypertension|high bp|high blood pressure', 'हाई बीपी|हाई ब्लड प्रेशर'],
  ['thyroid', 'थायराइड|थायरॉइड'],
  ['anaemia|anemia|anaemic|anemic|khoon ki kami', 'एनीमिया|खून की कमी'],
  ['cancer|tumou?rs?', 'कैंसर|ट्यूमर'],
  ['chicken ?pox|measles|mumps|khasra', 'चिकनपॉक्स|छोटी माता|खसरा'],
  [String.raw`fractures?|fractured|sprain(?:s|ed)?|pulled muscle|(?:muscle|muscular) (?:strain|pull)|moch`, 'फ्रैक्चर|मोच'],
  ['panic attacks?|anxiety|depression', 'पैनिक अटैक|एंग्जायटी|डिप्रेशन'],
  ['epilepsy|mirgi', 'मिर्गी'],
  ['gathiya', 'गठिया'],
  ['eczema|fungal|ringworm|scabies', 'फंगल|एक्जिमा'],
  ['sepsis', 'सेप्सिस'],
];

const DEV = String.raw`\u0900-\u097f`;
const NAMES = ILLNESSES.map(
  ([latin, hindi]) => new RegExp(`(?<![a-z])(?:${latin})(?![a-z])|(?<![${DEV}])(?:${plain(hindi)})(?![${DEV}])`),
);

// Words that turn a name into a guess about this person.
const GUESS = new RegExp(
  [
    String.raw`\b(?:likely|probabl[ey]|possibl[ey]|perhaps|maybe|could|may|might|must be|looks?|seems?|sounds?|appears?|suggests?|points? to|indicat\w*|signs? of|typical|consistent|caused by|due to|because of)\b`,
    String.raw`\b(?:lag(?:ta|ti|te)|lag rah\w*|ho sak\w*|shaa?yad|sambhav|wajah|vajah|karan)\b`,
    'लगत|लग रह|हो सक|शायद|संभव|सम्भव|वजह|कारण|संकेत',
  ].join('|'),
);

const RINGS_FOR_HELP = /112|108|११२|१०८/;

/** Says whether a piece of text names an illness the family did not bring up, or guesses at one. */
function guesser(req: Request): (text: string, question?: boolean) => boolean {
  const { conditions, allergies, familyFlags } = req.profile;
  const saved = plain([...conditions, ...allergies, ...familyFlags].join('\n'));
  const typed = plain(req.transcript.filter((m) => m.role === 'user').map((m) => m.text).join('\n'));
  const hasAllergy = allergies.length > 0;
  return (text, question = false) => {
    if (RINGS_FOR_HELP.test(text)) return false;
    const said = plain(text);
    const guessing = GUESS.test(said);
    return NAMES.some((name) => {
      if (!name.test(said) || name.test(saved)) return false;
      if (hasAllergy && name.test('allergy')) return false;
      // "Has a doctor ever told her she has asthma?" is a fair question; "Could it be dengue?" is a guess.
      if (question || name.test(typed)) return guessing;
      return true;
    });
  };
}

/** The text without its guessing sentences. What is left keeps its own punctuation. */
function withoutGuesses(text: string, guesses: (text: string, question?: boolean) => boolean): string {
  const sentences = text.match(/(?:\.(?=\d)|[^.!?।\n])+[.!?।\n]*\s*/g) ?? [];
  return sentences
    .filter((sentence) => !guesses(sentence, sentence.includes('?')))
    .join('')
    .trim();
}

// What stands in for a line that was taken out, in the app's own words (src/domain/careCopy.ts).
const HEADING: Record<'green' | 'yellow', Record<Lang, string>> = {
  green: {
    English: 'No danger sign in your answers. Keep watching.',
    Hindi: 'जवाबों में ख़तरे का कोई संकेत नहीं। तबीयत देखते रहें।',
    Hinglish: 'Jawabon mein khatre ka koi sanket nahi. Tabiyat dekhte rahein.',
  },
  yellow: {
    English: 'Watch closely and talk to a doctor',
    Hindi: 'नज़र रखें और डॉक्टर से बात करें',
    Hinglish: 'Nazar rakhein aur doctor se baat karein',
  },
};
const REASON: Record<Result['light'], Record<Lang, string>> = {
  green: {
    English: 'From your answers, nothing here points to an urgent problem right now.',
    Hindi: 'आपके जवाबों में अभी कोई गंभीर बात नहीं दिखी।',
    Hinglish: 'Aapke jawabon mein abhi koi serious baat nahi dikhi.',
  },
  yellow: {
    English: 'Some of your answers mean this is worth watching closely, though nothing points to an emergency right now.',
    Hindi: 'आपके कुछ जवाबों से लगता है कि इस पर नज़र रखना ज़रूरी है, हालाँकि अभी कोई इमरजेंसी नहीं लग रही।',
    Hinglish: 'Aapke kuch jawabon se lagta hai ki is par nazar rakhna zaroori hai, haalaanki abhi koi emergency nahi lag rahi.',
  },
  red: {
    English: 'From what you have told me, this may need urgent help. Please do not wait.',
    Hindi: 'आपकी बात से लगता है कि तुरंत मदद की ज़रूरत हो सकती है। इंतज़ार न करें।',
    Hinglish: 'Aapki baat se lagta hai ki turant madad ki zaroorat ho sakti hai. Intezaar na karein.',
  },
};
const DOCTOR: Record<Lang, string> = {
  English: 'Speak to a doctor if symptoms stay, get worse, or worry you.',
  Hindi: 'तकलीफ़ बनी रहे, बढ़े या चिंता हो तो डॉक्टर से बात करें।',
  Hinglish: 'Takleef bani rahe, badhe ya chinta ho toh doctor se baat karein.',
};

/**
 * The turn without any guess at what the illness is. `otherwise` is the plain question to ask when
 * nothing of the model's own question is left. In a red result an empty heading or doctor line is
 * filled in by the app, as it is when a dose was taken out. Watch-for signs are left as they are:
 * they say what to look out for, not what the person has.
 */
export function withoutIllnessGuesses(turn: Turn, req: Request, otherwise: string): Turn {
  const guesses = guesser(req);
  const message = withoutGuesses(turn.message, guesses);
  if (turn.result === undefined) {
    return message === '' ? { ...turn, message: otherwise, options: [] } : { ...turn, message };
  }
  const { light, heading, reasons, doNow, doctor } = turn.result;
  const kept = reasons.filter((line) => !guesses(line));
  return {
    ...turn,
    message,
    result: {
      ...turn.result,
      heading: !guesses(heading) ? heading : light === 'red' ? '' : HEADING[light][req.lang],
      reasons: kept.length > 0 || reasons.length === 0 ? kept : [REASON[light][req.lang]],
      doNow: doNow.filter((line) => !guesses(line)),
      doctor: !guesses(doctor) ? doctor : light === 'red' ? '' : DOCTOR[req.lang],
    },
  };
}
