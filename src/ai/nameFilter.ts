// Takes names out of what is sent to the AI. Everyone in the family list becomes their relation
// ("Mother"), and a doctor becomes "doctor". It works on the phone, before anything is sent.
//
// A name can be typed in another script or spelling than it was saved in ("Sunita", "Suneeta",
// "सुनीता"), so words are also compared by how they sound. That can be wrong, and a wrong swap would
// change what the AI reads about someone's health, so a sound that belongs to an everyday or medical
// word is never swapped, and the details lists (medicines, allergies) lose exact names only.
//
// Names of people who are not in the family list cannot be known here; the consent words say so.

import { questionBanks } from '../domain/questions';

/** Someone whose name must stay on the phone, and what is said instead. */
export type NamedPerson = { name: string; relation: string };

export type NameFilter = {
  /** The member's relation with every name taken out of it. */
  relation: string;
  /** Something said in the chat, without names, doctors' names, email addresses or phone numbers. */
  text: (text: string) => string;
  /** A list from the profile, without exact names. */
  list: (items: string[]) => string[];
};

/** What stands in for a person whose relation is empty or is only a name. */
export const NAMELESS_RELATION = 'family member';
const NAMELESS_DOCTOR = 'doctor';
const EMAIL_WORD = '(email)';
const PHONE_WORD = '(phone number)';

/**
 * What counts as a letter: Latin (with accents), Urdu, and Devanagari and the other Indian scripts
 * with their vowel signs. Plain ranges only: the engine on the phone may lack regex lookbehind and
 * Unicode property escapes, and a throw here would break every send.
 */
const LETTER =
  'A-Za-z\\u00C0-\\u024F\\u0300-\\u036F\\u0620-\\u065F\\u066E-\\u06D3\\u06D5-\\u06EF\\u06FA-\\u06FF' +
  '\\u0900-\\u0963\\u0971-\\u0DFF\\u1E00-\\u1EFF\\u200C\\u200D';
const WORD = new RegExp(`[${LETTER}]+`, 'g');

const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Lower case, with accents, nukta and joiners dropped and one nasal mark, so one spelling is one word. */
function plain(word: string): string {
  let text = word;
  try {
    text = word.normalize('NFD');
  } catch {
    // an engine that cannot normalise compares the word as it was typed
  }
  return text.replace(/[\u0300-\u036F\u093C\u200C\u200D]/g, '').replace(/\u0901/g, '\u0902').toLowerCase();
}

// ---- How a word sounds -------------------------------------------------------------------------

const DEVANAGARI = /[\u0900-\u097F]/;

const HINDI_CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'k', ग: 'g', घ: 'g', ङ: 'n', च: 'c', छ: 'c', ज: 'j', झ: 'j', ञ: 'n', ट: 't', ठ: 't', ड: 'd', ढ: 'd', ण: 'n',
  त: 't', थ: 't', द: 'd', ध: 'd', न: 'n', प: 'p', फ: 'p', ब: 'b', भ: 'b', म: 'm', य: 'i', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 's', ष: 's', स: 's', ह: 'h',
};
const HINDI_VOWELS: Record<string, string> = {
  इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'i', ऍ: 'e', ओ: 'o', औ: 'u', ऑ: 'o', '\u0950': 'om',
  '\u093F': 'i', '\u0940': 'i', '\u0941': 'u', '\u0942': 'u', '\u0943': 'ri', '\u0947': 'e', '\u0948': 'i', '\u0945': 'e',
  '\u094B': 'o', '\u094C': 'u', '\u0949': 'o',
};
const VIRAMA = '\u094D';

function hindiSound(word: string): string {
  const chars = Array.from(word.replace(/ज\u094Dञ/g, 'ग\u094Dय'));
  let sound = '';
  chars.forEach((char, index) => {
    const last = index === chars.length - 1;
    if (char === 'अ' || char === 'आ' || char === '\u093E') {
      if (index === 0 || last) sound += 'a';
    } else if (index === 0 && (char === 'ऐ' || char === 'औ')) {
      sound += char === 'ऐ' ? 'ai' : 'au';
    } else if (char === '\u0902') {
      if (!last) sound += 'n';
    } else if (HINDI_CONSONANTS[char] !== undefined) {
      const joined = chars[index - 1] === VIRAMA;
      // A doubled consonant (गुड्डू) counts once.
      if (joined && sound.endsWith(HINDI_CONSONANTS[char])) return;
      // A word that ends on joined consonants is said with a short "a": कृष्ण, सूर्य.
      sound += HINDI_CONSONANTS[char] + (last && joined ? 'a' : '');
    } else {
      sound += HINDI_VOWELS[char] ?? '';
    }
  });
  return sound;
}

function latinSound(word: string): string {
  return word
    .replace(/singh$/, 'sinh')
    .replace(/rao$/, 'rav')
    .replace(/x/g, 'ks')
    .replace(/ph|f/g, 'p')
    .replace(/chh?/g, 'C')
    .replace(/ck|c|q/g, 'k')
    .replace(/C/g, 'c')
    .replace(/sh/g, 's')
    .replace(/([kgjtdb])h/g, '$1')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ey$/, 'e')
    .replace(/ee|ie|y/g, 'i')
    .replace(/oo|ou/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/h(?=[^aeiou])/g, '')
    .replace(/(.)a+(?=.)/g, '$1');
}

/** Spellings folded the same way for both scripts. */
const fold = (sound: string) =>
  sound
    .replace(/n(?=[pb])/g, 'm')
    .replace(/([aeiou])\1+/g, '$1')
    .replace(/^m[ou]hme?d$/, 'mohmd');

/**
 * How a word (already `plain`) sounds, as short keys that are the same for one name in either script
 * and in its common spellings: "Sunita", "Suneeta" and "सुनीता" all give "sunita". Empty for a word in
 * another script. Hindi does not say whether an h is spoken before a consonant, so both are given.
 */
export function soundsOf(word: string): string[] {
  if (DEVANAGARI.test(word)) {
    const sound = hindiSound(word);
    return [...new Set([fold(sound), fold(sound.replace(/h(?=[^aeiou])/g, ''))])].filter((key) => key !== '');
  }
  return /^[a-z]+$/.test(word) ? [fold(latinSound(word))] : [];
}

/** "Raam" and "Ram": the same letters, with doubled ones counted once. */
const squeezed = (word: string) => word.replace(/(.)\1+/g, '$1');

const HINDI_LETTERS: Record<string, string> = {
  ख: 'kh', घ: 'gh', छ: 'ch', झ: 'jh', ठ: 'th', थ: 'th', ढ: 'dh', ध: 'dh', फ: 'ph', भ: 'bh', श: 'sh', ष: 'sh', य: 'y', च: 'ch',
  अ: 'a', आ: 'a', '\u093E': 'a', ऐ: 'ai', औ: 'au', '\u0948': 'ai', '\u094C': 'au', '\u0902': 'n',
};
const LONG_VOWELS: Record<string, string> = { ई: 'I', ऊ: 'U', '\u0940': 'I', '\u0942': 'U' };
const HINDI_SIGN = /[\u093E-\u094D\u0902]/;

/**
 * A word letter by letter in Latin. It is closer than `soundsOf`, so it tells the name Khan (खान)
 * from "kaan" (ear) and Jai (जय) from "ji", which sound alike there. With `long`, a long "ee" or "oo"
 * is kept apart as I or U, which tells Beena (बीना) from "bina" (बिना, without).
 */
function lettersOf(word: string, long = false): string {
  let letters = word;
  if (DEVANAGARI.test(word)) {
    const chars = Array.from(word);
    letters = chars
      .map((char, index) => {
        const latin = (long ? LONG_VOWELS[char] : undefined) ?? HINDI_LETTERS[char] ?? HINDI_CONSONANTS[char] ?? HINDI_VOWELS[char] ?? '';
        const next = chars[index + 1];
        const silent = next === undefined || HINDI_SIGN.test(next);
        return HINDI_CONSONANTS[char] === undefined || silent ? latin : `${latin}a`;
      })
      .join('');
  }
  return squeezed(letters.replace(/ee/g, long ? 'I' : 'i').replace(/oo/g, long ? 'U' : 'u').replace(/w/g, 'v').replace(/z/g, 'j').replace(/f/g, 'ph'))
    .replace(/ay$/, 'ai')
    .replace(/^a[iy][ae]?sha$/, 'aisha')
    .replace(/^[ai]y[ae]r$/, 'iyer')
    .replace(/^verma$/, 'varma');
}

// ---- Words that are never taken for a name by their sound ----------------------------------------

/** Everyday, body, symptom, relation and yes/no words. Hinglish covers Hindi too: they sound alike. */
const ORDINARY = `
  ji jee haan han ha yes yeah no nahi nahin nhi na naa none ok okay theek thik sure pata maloom
  jo ko ka ki ke se ne hi bhi to toh wo woh voh ye yeh ya aur ab abhi is us un in main mai mein me men hai hain ho hoon hu hua hui hue
  tha thi the raha rahi rahe gaya gayi gaye kar karo kare karna kiya diya liya lena dena de do le lo jab tab kab kaise kaisa kaisi kahan
  kyun kya kaun kuch koi sab sabhi har bina sirf bas par pe upar neeche andar bahar saath sath baad pehle phir fir tak jaisa jaise jaisi
  aisa aise aisi waisa waise itna kitna bahut bohot zyada jyada kam thoda thodi bilkul lekin magar agar mera meri mere mujhe hum humein
  aap aapka apna apni apne unka unki unke uska uski uske inka iski iska iske tum tera teri
  aaj kal parso subah sham shaam raat rat din dino hafte hafta mahina mahine saal baje ghanta ghante minute roz roj kabhi
  ek do teen char paanch panch chhe saat aath nau das bees tees sau
  maa ma mummy mom mother papa pita dad father baap beta beti bhai bhaiya behen behan bahan sister brother pati patni wife husband son
  daughter dada dadi nana nani chacha chachi mama mami mausi mausa bua phupha tau tai aunt aunty uncle baby bachcha bachche bachchi child
  children kid family member parent grandmother grandfather sasur saas bahu damad jija sala saali
  sar sir ser head aankh aankhen eye eyes kaan ear naak nose munh muh mouth gala throat gardan neck seena sina chhati chest pet pait
  stomach peeth back kamar haath hath hand ungli pair paer per foot feet leg legs arm arms ghutna ghutne knee tvacha skin dil heart
  haddi bone khoon khun blood saans sans saas breath jodo joints jeebh tongue daant dant tooth teeth honth hont lips nakhun nabz pulse
  dard pain ache bukhar fever tap taap khansi khaansi cough sardi zukam jukam cold ulti vomit dast loose motion motions latrine potty
  tatti peshab pesab urine susu chakkar dizzy kamzor kamzori kamjori weak thakan thaka tired sujan soojan sujana swelling jalan
  burning khujli itching dane daane rash chot injury ghav zakhm kata katna jala jalna sunn numb behosh behoshi hosh faint jhatke daura
  mirgi fits lakwa paralysis neela neele neeli blue peela peele peeli yellow laal lal red kala kaala kaale kali black safed white hara
  garam thanda thand hot garmi pasina sweat ghabrahat dhadkan sugar sakkar bp pressure thyroid asthma dama cancer tb infection allergy
  gas acidity kabz sar neend sona sone so soya jaagna uthna khana khane khaya khaye peena peene piya paani pani water doodh milk
  bhookh bhukh pyaas dawa dava dawai dawaiyan medicine tablet goli syrup teeka vaccine jaanch test report parchi aaram aram rest mar
  marna mara maut jaan jan jeena zinda zehar jahar poison saanp snake kutta dog bichhu accident gir gira giri girna gire chal chalna
  dekh dekha dikha dikhna sunna suna sunai bol bola bole bolna batao bataya laga lagi lage lagta lag raha aana aaya aayi aata aati aa ja
  jana jata jati ruk ruka ruki band shuru badh badha kam theek mild severe better worse same moderate nazar najar aasan
  hari haari mudit dhire dheere jaldi tez tej halka halki bhari bhaari naram sakht geela sukha sookha
  the a an and or of on in at it is are am was were be been he she they his her him them my your our we you me i not but for from with
  since has have had do does did can cannot will would one two some any all more less very much now then than this that there here when
  what who how why after before again also only still just so if as by to up out off over day days week weeks month months year years
  kaleja kaleji sabji bhaji
  hour hours time today yesterday morning evening night left right side part area feel feeling feels felt get gets got getting give gave
  given go goes going gone come came make made take took taken say says said tell told see saw seen look looks need needs help please
  bad good high low long short small big new old first last little many few own other same like want put run sit stand walk sleep eat
  drink food home care doctor nurse hospital clinic mail call mall line man men woman boy girl name
`;

/** Words in the names of clinics and titles, which say nothing about who the doctor is. */
const CLINIC = `
  hospital clinic nursing home city care centre center medical health family general eye dental skin bone child children heart ear nose
  throat specialist surgeon physician dentist govt government sarkari aspataal and the of on road doctor sahab sahib saab sir madam opd
  physiotherapist pharmacy chemist lab laboratory public private district memorial trust multi speciality super
`;

/** Titles and small words inside a saved name, which are not the name. */
const NOT_A_NAME = new Set(
  'ji jee जी mr mrs ms miss md dr doctor smt shri shree sri kumari of the and late sir madam श्री श्रीमती डॉ डॉक्टर'.split(' ').map(plain),
);

const wordsIn = (text: string) => text.split(/\s+/).filter((word) => word !== '');

const ORDINARY_WORDS = new Set<string>([
  ...wordsIn(ORDINARY),
  ...wordsIn(CLINIC),
  ...Object.values(questionBanks)
    .flatMap((bank) => bank.flatMap(({ message, options }) => [message, ...options]))
    .flatMap((line) => line.match(WORD) ?? [])
    .map(plain),
]);
const ORDINARY_SOUNDS = new Set([...ORDINARY_WORDS].flatMap(soundsOf));
const ORDINARY_LETTERS = new Set([...ORDINARY_WORDS].map((word) => lettersOf(word)));
const ORDINARY_LONG_LETTERS = new Set([...ORDINARY_WORDS].map((word) => lettersOf(word, true)));
const hasLongVowel = (letters: string) => /[IU]/.test(letters);
/** Words said about a person: "Lal ko", "सोना जी". Before one of these an everyday word can be a name. */
const PERSON_MARKS = new Set(['ko', 'ne', 'ji', 'jee', 'को', 'ने', 'जी']);
/** "Beena ki tabiyat": only a person has one. The sound covers तबीयत and तबियत too. */
const OF_WORDS = new Set(['ki', 'की']);
const WELLBEING_SOUND = 'tbit';
/**
 * Except these, which stand before such a mark themselves: "is ko", "sab ne", "haan ji", "beti ki
 * tabiyat". A relation is not a name, and taking it for one would name the wrong person.
 */
const NEVER_MARKED_SOUNDS = new Set(
  wordsIn(`
    us is un in kis jis jin kin hum ham tum aap sab kisi koi mujh tujh ek do teen dono khud ji so yes jo wo ye haan ha na nahi theek bas
    maa ma mata mummy papa pita dad baap beta beti bhai bhaiya behen bahan didi pati patni dada dadi nana nani chacha chachi mama mami
    mausi mausa bua phupha tau tai uncle aunty bachcha bachche bachchi sasur saas bahu damad jija sala saali
  `).flatMap(soundsOf),
);
const CLINIC_WORDS = new Set(wordsIn(CLINIC));

const isOrdinary = (word: string) => ORDINARY_WORDS.has(word) || soundsOf(word).some((key) => ORDINARY_SOUNDS.has(key));

/**
 * Common surnames, only ever looked for straight after "Dr" or "Doctor": a doctor nobody saved.
 */
const SURNAME_SOUNDS = new Set(
  wordsIn(`
    sharma verma varma gupta singh sinha rao reddy patel mehta kumar kumari shah jain agarwal aggarwal agrawal iyer iyengar nair menon
    pillai khan ansari shaikh sheikh ahmed ali das dutta datta bose basu ghosh roy sen saha banerjee mukherjee chatterjee joshi mishra
    mishr pandey tiwari trivedi dwivedi chaturvedi shukla dubey yadav chauhan rathore rajput thakur chopra kapoor kapur malhotra khanna
    arora sethi bhatia bansal mittal goyal garg jindal desai kulkarni patil deshmukh joshi naik shetty hegde gowda naidu murthy rajan
    krishnan raman srinivasan venkatesh prasad saxena srivastava mathur bhatt bhat kaul dhar gill sandhu sidhu dhillon grewal bedi
    anand mehra kohli tandon vohra chawla ahuja batra juneja soni modi parekh parikh shinde pawar jadhav more kale fernandes dsouza
    thomas george mathew joseph john jacob
  `).flatMap(soundsOf),
);

// ---- Name endings -------------------------------------------------------------------------------

/** Said onto a name and dropped with it: "Sunitaji", "Rohanbhai". */
const HONORIFICS = ['bhaiya', 'didi', 'uncle', 'aunty', 'saab', 'sahab', 'bhai', 'behen', 'ben', 'jee', 'ji', 'भाई', 'बहन', 'बेन', 'दीदी', 'साहब', 'जी'];
/** Typed onto a name without a space, and kept: "Sunitako". */
const PARTICLES = ['ko', 'ka', 'ki', 'ke', 'ne', 'se', 's', 'को', 'का', 'की', 'के', 'ने', 'से'];
const MIN_LETTERS_FOR_HONORIFIC = 3;
const MIN_LETTERS_FOR_PARTICLE = 4;

/**
 * The word as it is, then with an ending taken off, with what has to be kept of that ending.
 * `honoured`: a "ji" or the like came off, so what is left is a person.
 */
function readings(word: string): { stem: string; kept: string; honoured: boolean }[] {
  const found = [{ stem: word, kept: '', honoured: false }];
  const add = (stem: string, kept: string) => {
    for (const ending of HONORIFICS) {
      if (stem.endsWith(ending) && stem.length - ending.length >= MIN_LETTERS_FOR_HONORIFIC) {
        found.push({ stem: stem.slice(0, -ending.length), kept, honoured: true });
      }
    }
  };
  add(word, '');
  for (const ending of PARTICLES) {
    const stem = word.slice(0, -ending.length);
    if (!word.endsWith(ending) || stem.length < MIN_LETTERS_FOR_PARTICLE) continue;
    const kept = ending === 's' ? '' : ` ${ending}`;
    found.push({ stem, kept, honoured: false });
    add(stem, kept);
  }
  return found;
}

// ---- Finding whose name a word is ----------------------------------------------------------------

/** Names shorter than this are never swapped word by word: a one-letter name would garble every letter. */
const MIN_NAME_CHARS = 2;
/** The same for a doctor's name without "Dr" in front of it. */
const MIN_DOCTOR_CHARS = 3;
/** The same script spelled another way needs more to go on than one name in two scripts. */
const MIN_CHARS_SAME_SCRIPT = 4;
const MIN_SOUND_SAME_SCRIPT = 3;
const MIN_SOUND = 2;

type Owners = Set<number>;
type Match = { owners: Owners; kept: string; word: string };

/** Looks words up among the names of a list of people (or doctors), each known by its place in it. */
class NameIndex {
  private readonly exact = new Map<string, Owners>();
  private readonly bySound = new Map<string, { word: string; owner: number }[]>();
  private readonly byLetters = new Map<string, Owners>();
  private readonly byLongLetters = new Map<string, Owners>();

  constructor(names: string[], private readonly minChars: number, skip: (word: string) => boolean) {
    names.forEach((name, owner) => {
      const words = (name.match(WORD) ?? []).map(plain).filter((word) => !NOT_A_NAME.has(word) && !skip(word));
      const joined = words.length > 1 ? [words.join('')] : [];
      for (const word of [...words, ...joined]) {
        if (word.length < minChars) continue;
        this.exact.set(word, new Set([...(this.exact.get(word) ?? []), owner]));
        const letters = lettersOf(word);
        if (letters.length >= MIN_DOCTOR_CHARS && !ORDINARY_LETTERS.has(letters)) {
          this.byLetters.set(letters, new Set([...(this.byLetters.get(letters) ?? []), owner]));
        }
        const long = lettersOf(word, true);
        if (long.length >= MIN_DOCTOR_CHARS && hasLongVowel(long) && !ORDINARY_LONG_LETTERS.has(long)) {
          this.byLongLetters.set(long, new Set([...(this.byLongLetters.get(long) ?? []), owner]));
        }
        for (const key of soundsOf(word)) {
          if (key.length < MIN_SOUND) continue;
          this.bySound.set(key, [...(this.bySound.get(key) ?? []), { word, owner }]);
        }
      }
    });
  }

  /**
   * Whose name this word (already `plain`) is, or null. `exactOnly` leaves out likenesses. `marked`
   * says the next words show it is a person ("ko", "ji", "ki tabiyat"), so an everyday word may be a name too.
   */
  find(word: string, exactOnly: boolean, marked = false): Match | null {
    for (const { stem, kept } of readings(word)) {
      // "jaise" is a word of its own, not the name Jai with "se" on it.
      if (stem !== word && isOrdinary(word)) continue;
      const owners = this.exact.get(stem);
      if (owners !== undefined) return { owners, kept, word: stem };
    }
    if (exactOnly || NOT_A_NAME.has(word)) return null;
    if (!ORDINARY_WORDS.has(word)) {
      for (const { stem, kept } of readings(word)) {
        const owners = this.byLetters.get(lettersOf(stem)) ?? this.byLongLetters.get(lettersOf(stem, true));
        if (owners !== undefined) return { owners, kept, word: stem };
      }
    }
    if (isOrdinary(word) && !marked) return null;
    for (const { stem, kept, honoured } of readings(word)) {
      const owners = this.like(stem, honoured || (marked && stem === word));
      if (owners.size > 0) return { owners, kept, word: stem };
    }
    return null;
  }

  private like(word: string, marked: boolean): Owners {
    const owners: Owners = new Set();
    if (word.length < this.minChars) return owners;
    for (const key of soundsOf(word)) {
      if (marked ? NEVER_MARKED_SOUNDS.has(key) : ORDINARY_SOUNDS.has(key)) continue;
      for (const name of this.bySound.get(key) ?? []) {
        const sameScript = DEVANAGARI.test(name.word) === DEVANAGARI.test(word);
        const enough =
          !sameScript ||
          squeezed(name.word) === squeezed(word) ||
          (key.length >= MIN_SOUND_SAME_SCRIPT && Math.min(name.word.length, word.length) >= MIN_CHARS_SAME_SCRIPT);
        if (enough) owners.add(name.owner);
      }
    }
    return owners;
  }
}

// ---- Emails, phone numbers and the app's own opening line -----------------------------------------

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
/**
 * Ten or more digits in a row, or an Indian number typed in groups: a mobile (5-5, 3-3-4, 4-3-3 or
 * 2-4-4), a landline or a toll-free one. Readings in a row ("100 101 102 103"), 112, 108, dates and
 * blood pressure are not touched.
 */
const D = '[0-9\\u0966-\\u096F]';
const GAP = '[\\s-]';
const MOBILE_GROUPS = [[5, 5], [3, 3, 4], [4, 3, 3], [2, 4, 4]]
  .map(([first, ...rest]) => `[6-9६-९]${D}{${first - 1}}` + rest.map((count) => `${GAP}${D}{${count}}`).join(''))
  .join('|');
const PHONE = new RegExp(
  `(^|[^0-9\\u0966-\\u096F])(?:\\+?${D}{10,}|(?:\\+?(?:91|९१)${GAP}?|[0०]${GAP}?)?(?:${MOBILE_GROUPS})|\\+${D}{1,3}(?:[\\s-]?${D}{2,5}){2,5}|[0०]${D}{2,4}${GAP}(?:${D}{6,8}|${D}{3,4}${GAP}${D}{4})|[1१][89८९][0०]{2}${GAP}${D}{3}${GAP}${D}{4})(?!${D})`,
  'g',
);

/**
 * The doctor in the opening line's own sentence about a prescription (`prescriptionLine`). The
 * prescription may have been changed or deleted since, so its doctor may not be in the list.
 */
const DAY = '[0-9०-९]{1,2} [^\\s.]+ [0-9०-९]{4}';
const PRESCRIPTION_LINES: [RegExp, string][] = [
  [new RegExp(`(the prescription from )(?!the visit on )(.+)( on ${DAY}\\.)`, 'g'), `$1${NAMELESS_DOCTOR}$3`],
  [new RegExp(`(मुझे ${DAY} की )(?!विज\u093C?िट वाली)(.+)( वाली पर्ची दिख रही)`, 'g'), `$1${NAMELESS_DOCTOR}$3`],
  [new RegExp(`(Mujhe ${DAY} ki )(?!visit wali)(.+)( wali parchi dikh rahi)`, 'g'), `$1${NAMELESS_DOCTOR}$3`],
];

// ---- The filter -----------------------------------------------------------------------------------

/** "Dr", "Dr.", "Doctor" and the Hindi forms. */
const TITLES = new Set(['dr', 'doctor', 'डॉ', 'डा', 'डॉक्टर', 'डाक्टर'].map(plain));
const SHORT_TITLES = new Set(['dr', 'डॉ', 'डा'].map(plain));

/** Between the words of one name: a space, a dot or a hyphen, never a comma or a new line. */
const JOINS_NAME = /^[ .\-\u00A0]{1,3}$/;

type Token = { raw: string; word: string; before: string };

/** The text as words, each with what stands before it, and what is left after the last. */
function tokensOf(text: string): { tokens: Token[]; tail: string } {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(WORD)) {
    tokens.push({ raw: match[0], word: plain(match[0]), before: text.slice(end, match.index) });
    end = match.index + match[0].length;
  }
  return { tokens, tail: text.slice(end) };
}

/** Whether what is said straight after this word shows that it is a person. */
function isMarked(tokens: Token[], index: number): boolean {
  const follows = (at: number) => at < tokens.length && JOINS_NAME.test(tokens[at].before);
  if (!follows(index + 1)) return false;
  const next = tokens[index + 1].word;
  if (PERSON_MARKS.has(next)) return true;
  return OF_WORDS.has(next) && follows(index + 2) && soundsOf(tokens[index + 2].word).includes(WELLBEING_SOUND);
}

const together = (a: Owners, b: Owners): Owners => new Set([...a].filter((owner) => b.has(owner)));

/**
 * The filter for one check-in: `member` is who it is about, `others` the rest of the family list and
 * `doctors` the names on this member's prescriptions.
 */
export function makeNameFilter(member: NamedPerson, others: NamedPerson[] = [], doctors: string[] = []): NameFilter {
  const people = [member, ...others];
  const peopleIndex = new NameIndex(people.map((person) => person.name), MIN_NAME_CHARS, () => false);
  const doctorIndex = new NameIndex(doctors, MIN_DOCTOR_CHARS, (word) => CLINIC_WORDS.has(word) || isOrdinary(word));

  // Whole names first, as they were saved, longest first: they may hold signs or single letters.
  const whole = (names: string[]) =>
    names
      .map((name, owner) => ({ name: name.trim(), owner }))
      .filter(({ name }) => name.length >= MIN_NAME_CHARS)
      .sort((a, b) => b.name.length - a.name.length)
      .map(({ name, owner }) => ({ pattern: new RegExp(`(^|[^${LETTER}])${escapeForRegExp(name)}(?![${LETTER}])`, 'gi'), owner }));
  const wholePeople = whole(people.map((person) => person.name));
  const wholeDoctors = whole(doctors).filter(({ owner }) => doctors[owner].trim().length >= MIN_DOCTOR_CHARS);

  // While it works, a swapped name is one sign from Unicode's private area, so that what is put in
  // is never itself read as a name. DOCTOR_SIGN is the first; each person's comes after it.
  const FIRST_SIGN = 0xe000;
  const DOCTOR_SIGN = String.fromCharCode(FIRST_SIGN);
  const signOf = (owner: number) => String.fromCharCode(FIRST_SIGN + 1 + owner);
  /** Said when a word fits several people and none of them is the member. */
  const SOMEONE = people.length;

  /** One name word may be shared by a family: it is the member's if it can be. */
  const ownerOf = (owners: Owners) => (owners.has(0) ? 0 : owners.size === 1 ? [...owners][0] : SOMEONE);

  function hide(text: string, exactOnly: boolean): string {
    let out = text.replace(/[\uE000-\uF8FF]/g, '');
    for (const { pattern, owner } of wholePeople) out = out.replace(pattern, (_match, before: string) => before + signOf(owner));
    for (const { pattern } of wholeDoctors) out = out.replace(pattern, (_match, before: string) => before + DOCTOR_SIGN);

    const { tokens, tail } = tokensOf(out);
    let result = '';
    for (let i = 0; i < tokens.length; i++) {
      const { raw, word, before } = tokens[i];
      if (TITLES.has(word)) {
        const last = endOfDoctor(tokens, i, exactOnly);
        if (last > i) {
          result += before + DOCTOR_SIGN;
          i = last;
          continue;
        }
      }
      const match = peopleIndex.find(word, exactOnly, isMarked(tokens, i));
      if (match !== null) {
        let { owners, kept } = match;
        const used = new Set([match.word]);
        // The words of one name, said together, are one person.
        while (kept === '' && i + 1 < tokens.length && JOINS_NAME.test(tokens[i + 1].before)) {
          const next = peopleIndex.find(tokens[i + 1].word, exactOnly, isMarked(tokens, i + 1));
          if (next === null || used.has(next.word) || together(owners, next.owners).size === 0) break;
          owners = together(owners, next.owners);
          used.add(next.word);
          kept = next.kept;
          i += 1;
        }
        result += before + signOf(ownerOf(owners)) + kept;
        continue;
      }
      const doctor = doctorIndex.find(word, exactOnly);
      result += before + (doctor === null ? raw : DOCTOR_SIGN + doctor.kept);
    }
    return (
      (result + tail)
        // "Dr" in front of a whole saved name is part of it.
        .replace(new RegExp(`(^|[^${LETTER}])(?:dr|doctor|डॉ|डॉक्टर)[ .]*${DOCTOR_SIGN}`, 'gi'), `$1${DOCTOR_SIGN}`)
        .replace(new RegExp(`${DOCTOR_SIGN}(?:[ .-]+${DOCTOR_SIGN})+`, 'g'), DOCTOR_SIGN)
    );
  }

  /** The last word of the doctor's name that begins with the title at `start`; `start` when there is none. */
  function endOfDoctor(tokens: Token[], start: number, exactOnly: boolean): number {
    let at = start + 1;
    while (at < tokens.length && tokens[at].word.length === 1 && JOINS_NAME.test(tokens[at].before)) at += 1; // initials
    const isName = (index: number): boolean => {
      if (index >= tokens.length || !JOINS_NAME.test(tokens[index].before)) return false;
      const { raw, word } = tokens[index];
      if (doctorIndex.find(word, exactOnly) !== null) return true;
      if (exactOnly || ORDINARY_WORDS.has(word)) return false;
      if (soundsOf(word).some((key) => SURNAME_SOUNDS.has(key))) return true;
      // "Dr Zubeida": a capital letter after the short title is a name, whoever it is.
      return SHORT_TITLES.has(tokens[start].word) && /^[A-Z]/.test(raw) && !isOrdinary(word);
    };
    if (!isName(at)) return start;
    while (isName(at + 1)) at += 1;
    return at;
  }

  const show = (hidden: string, relations: string[]) =>
    hidden.replace(/[\uE000-\uF8FF]/g, (sign) => {
      const owner = sign.charCodeAt(0) - FIRST_SIGN - 1;
      return owner < 0 ? NAMELESS_DOCTOR : (relations[owner] ?? NAMELESS_RELATION);
    });

  // A relation is typed by hand and can hold a name ("Sunita (wife)"), so it is cleaned before it
  // stands in for one.
  const relations = people.map(({ relation }) => show(hide(relation, false), []).trim() || NAMELESS_RELATION);

  return {
    relation: relations[0],
    text: (text) => {
      let out = text.replace(EMAIL, EMAIL_WORD).replace(PHONE, (_match, before: string) => before + PHONE_WORD);
      for (const [pattern, instead] of PRESCRIPTION_LINES) out = out.replace(pattern, instead);
      return show(hide(out, false), relations);
    },
    list: (items) => items.map((item) => show(hide(item, true), relations)),
  };
}
