import { hasUrgentWords, positiveSymptomText } from '../../src/domain/urgent';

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
