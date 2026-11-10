import { hasSelfHarmWords, hasUrgentWords, normaliseForMatching, positiveSymptomText } from '../../src/domain/urgent';
import { CALM_PROBES, SELF_HARM_PROBES, URGENT_PROBES } from './urgentProbes';

describe('hasUrgentWords', () => {
  it.each([
    'I cannot breathe',
    "I can't breathe",
    'she is struggling to breathe',
    'saans nahi aa rahi',
    'seene mein dard aur saans nahi aa rahi',
    'chest pain spreading to arm',
    'chest pain with sweating',
    'behosh hai',
    'behosh ho gaye',
    'सांस नहीं आ रही',
    'बेहोश हो गए',
    'खून रुक नहीं रहा',
    "bleeding won't stop",
    'heavy bleeding',
    'sudden severe headache',
    'sudden weakness in the left arm',
    'blue lips',
    'he is having a seizure',
    'one sided weakness',
    'thinking about suicide',
  ])('flags a clear emergency: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each([
    'no chest pain',
    'No chest pain',
    'I have no chest pain, just a cough',
    'Chest pain nahi hai',
    'No headache. No fever.',
    'behosh nahi hai',
    'behosh nahin',
    'I am not unconscious',
    'बेहोश नहीं हैं',
    'my uncle had a stroke',
    'My father had a stroke',
    'History of seizures',
    'Not sure about chest pain',
    'bleeding stopped',
    'sudden mild headache',
    'i have one of this problem',
    'I have a fever',
    '',
  ])('does not flag a denial, history or vague text: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(false);
  });

  it.each([
    'No fever but I cannot breathe',
    'No longer having one sided weakness',
    'No chest pain but blue lips',
  ])('still flags new danger next to a denial: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(hasUrgentWords('I CANNOT BREATHE')).toBe(true);
    expect(hasUrgentWords('Saans Nahi aa rahi')).toBe(true);
  });

  // Phone keyboards turn ' into a curly apostrophe (U+2019, sometimes U+2018). Written as
  // escapes so the file's encoding can never turn them back into plain apostrophes.
  it.each([
    'I can\u2019t breathe',
    'she can\u2018t breathe',
    'bleeding won\u2019t stop',
    'the bleeding won\u2018t stop',
    'bleeding doesn\u2019t stop',
    'No fever but I can\u2019t breathe',
  ])('flags a clear emergency written with a curly apostrophe: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each([
    'she can\u2019t sleep',
    'it\u2019s just a cough',
    'the bleeding stopped and it won\u2019t come back',
  ])('does not flag ordinary text with a curly apostrophe: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(false);
  });

  // Hindi "no breath": the standard spelling of साँस uses candrabindu (U+0901), but many people
  // and keyboards type anusvara (U+0902), and नहीं is sometimes typed with candrabindu too.
  // They all mean the same and must all be caught. The marks are written as escapes so that
  // no editor can turn one spelling into the other.
  const CANDRABINDU = '\u0901';
  const ANUSVARA = '\u0902';

  it.each([
    ['candrabindu in साँस, anusvara in नहीं', CANDRABINDU, ANUSVARA],
    ['anusvara in both', ANUSVARA, ANUSVARA],
    ['candrabindu in both', CANDRABINDU, CANDRABINDU],
    ['anusvara in साँस, candrabindu in नहीं', ANUSVARA, CANDRABINDU],
  ])('flags Hindi "no breath" with %s', (_name, saansMark, nahinMark) => {
    expect(hasUrgentWords(`सा${saansMark}स नही${nahinMark} आ रही`)).toBe(true);
    expect(hasUrgentWords(`सीने में दर्द है और सा${saansMark}स नही${nahinMark}`)).toBe(true);
  });

  it.each([CANDRABINDU, ANUSVARA])('flags Hindi "blood will not stop" with नहीं typed with %s', (mark) => {
    expect(hasUrgentWords(`खून रुक नही${mark} रहा`)).toBe(true);
    expect(hasUrgentWords(`खून नही${mark} रुक रहा`)).toBe(true);
  });

  it.each([CANDRABINDU, ANUSVARA])('still reads "not unconscious" with नहीं typed with %s as a denial', (mark) => {
    expect(hasUrgentWords(`बेहोश नही${mark} हैं`)).toBe(false);
    expect(hasUrgentWords(`बेहोश नही${mark} हैं पर सा${ANUSVARA}स नही${mark} आ रही`)).toBe(true);
  });

  it('gives the same answer for composed and decomposed Unicode forms', () => {
    for (const text of [
      `सा${CANDRABINDU}स नहीं आ रही`,
      'बेहोश हो गए',
      'बेहोश नहीं हैं',
      'I can\u2019t breathe',
      'no chest pain',
    ]) {
      expect(hasUrgentWords(text.normalize('NFD'))).toBe(hasUrgentWords(text.normalize('NFC')));
    }
  });
});

describe('positiveSymptomText', () => {
  it('removes explicit local denials and keeps everything else', () => {
    expect(positiveSymptomText('no chest pain, but a cough').trim()).toBe(', but a cough');
    expect(positiveSymptomText('Chest pain nahi hai aur bukhar').trim()).toBe('aur bukhar');
  });

  it('does not treat uncertainty or unknown history as a denial', () => {
    expect(positiveSymptomText('not sure about chest pain')).toBe('not sure about chest pain');
  });
});

describe('normaliseForMatching', () => {
  it('composes Unicode (NFC), so the same word typed two ways compares equal', () => {
    expect(normaliseForMatching('सा\u0901स'.normalize('NFD'))).toBe('सा\u0901स'.normalize('NFC'));
    expect(normaliseForMatching('प\u095C')).toBe('प\u0921\u093C');
  });

  it('removes zero-width characters', () => {
    expect(normaliseForMatching('can\u200Bt b\u200Creathe\u200D\uFEFF')).toBe('cant breathe');
  });

  it('reads curly and modifier apostrophes as a plain one', () => {
    expect(normaliseForMatching('can\u2019t can\u2018t can\u02BCt')).toBe("can't can't can't");
  });

  it('collapses every run of white space, of any kind, to one space', () => {
    expect(normaliseForMatching('saans  nahi\n\taa\u00A0rahi')).toBe('saans nahi aa rahi');
  });

  it('lower-cases', () => {
    expect(normaliseForMatching('I CANNOT Breathe')).toBe('i cannot breathe');
  });
});

// Final review C3: every phrase it found the backstop missing, and the same danger said in the
// other two languages. The table lives in urgentProbes.ts so the engine's tests use it too.
describe('hasUrgentWords: the final-review probe table', () => {
  it.each(URGENT_PROBES.map((p) => [p.group, p.lang, p.text]))('%s (%s): %j is urgent', (_group, _lang, text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each(CALM_PROBES.map((p) => [p.group, p.lang, p.text]))('%s (%s): %j is not urgent', (_group, _lang, text) => {
    expect(hasUrgentWords(text)).toBe(false);
  });

  it('covers every danger group in English, Hinglish and Hindi', () => {
    const groupOf = (group: string) => (group.startsWith('breathing') || group === 'not breathing' ? 'breathing' : group);
    const langs = new Map<string, Set<string>>();
    for (const { group, lang } of URGENT_PROBES) {
      const key = groupOf(group);
      langs.set(key, (langs.get(key) ?? new Set()).add(lang));
    }
    expect([...langs.keys()].sort()).toEqual(
      [
        'bleeding',
        'blue lips',
        'breathing',
        'choking',
        'collapse',
        'electric shock',
        'heart',
        'overdose',
        'poison',
        'seizure',
        'self-harm',
        'serious injury',
        'snake bite',
        'stroke',
        'vomiting blood',
      ],
    );
    for (const [group, seen] of langs) {
      expect({ group, langs: [...seen].sort() }).toEqual({ group, langs: ['English', 'Hindi', 'Hinglish'] });
    }
  });

  it('still flags a real danger after a denial in the same message', () => {
    expect(hasUrgentWords('saans nahi phool rahi, par khoon nahi ruk raha')).toBe(true);
    expect(hasUrgentWords('no breathing problem but he fainted')).toBe(true);
    expect(hasUrgentWords('सा\u0901स नही\u0902 फूल रही, पर बेहोश हो गए')).toBe(true);
  });
});

describe('hasSelfHarmWords', () => {
  it.each(SELF_HARM_PROBES.map((p) => [p.lang, p.text]))('reads (%s) %j as self-harm wording, which is also urgent', (_lang, text) => {
    expect(hasSelfHarmWords(text)).toBe(true);
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each(['self-harm', 'Self harm thoughts', 'I don\u2019t want to live', 'mar jaana chahta hoon', 'jeena nahi chahti'])(
    'reads %j as self-harm wording',
    (text) => {
      expect(hasSelfHarmWords(text)).toBe(true);
      expect(hasUrgentWords(text)).toBe(true);
    },
  );

  it.each(URGENT_PROBES.filter((p) => p.group !== 'self-harm').map((p) => [p.group, p.text]))(
    'does not read another danger (%s) %j as self-harm',
    (_group, text) => {
      expect(hasSelfHarmWords(text)).toBe(false);
    },
  );

  it.each(['I have a fever', 'no chest pain', 'she is tired of the cough', ''])('does not read %j as self-harm', (text) => {
    expect(hasSelfHarmWords(text)).toBe(false);
  });
});

// The description typed after "I will describe it" (final review I2) must reach red when it says
// the bleeding is heavy, however the words are ordered.
describe('hasUrgentWords: heavy bleeding in any order', () => {
  it.each([
    'she is 8 months pregnant and bleeding heavily',
    'bleeding a lot',
    'bleeding very heavily',
    'bahut khoon beh raha hai',
    'बहुत खून बह रहा है',
  ])('flags %j', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });
});

// Device check N3: any bleeding in pregnancy is an emergency, not only heavy bleeding.
describe('hasUrgentWords: bleeding in pregnancy', () => {
  it.each([
    'she is 8 months pregnant and bleeding',
    '8 months pregnant and bleeding',
    'bleeding during pregnancy',
    'Pregnant, some bleeding since morning',
    'pregnant hai aur khoon aa raha hai',
    'wife pregnant hai, bleeding ho rahi hai',
    'garbhvati hai aur khoon aa raha hai',
    'गर्भवती है और खून आ रहा है',
    'प्रेग्नेंट है, ब्लीडिंग हो रही है',
  ])('flags %j', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each([
    'she is pregnant',
    'pregnant, no bleeding',
    'she is pregnant and not bleeding',
    'pregnant hai, khoon nahi aa raha',
    'गर्भवती है, खून नहीं आ रहा',
    'pregnant with a mild cough',
  ])('does not flag %j', (text) => {
    expect(hasUrgentWords(text)).toBe(false);
  });

  it('still flags blood that will not stop, with no pregnancy', () => {
    expect(hasUrgentWords('khoon nahi ruk raha')).toBe(true);
    expect(hasUrgentWords('खून नहीं रुक रहा')).toBe(true);
  });
});
