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
    'I can’t breathe',
    'she can‘t breathe',
    'bleeding won’t stop',
    'the bleeding won‘t stop',
    'bleeding doesn’t stop',
    'No fever but I can’t breathe',
  ])('flags a clear emergency written with a curly apostrophe: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(true);
  });

  it.each([
    'she can’t sleep',
    'it’s just a cough',
    'the bleeding stopped and it won’t come back',
  ])('does not flag ordinary text with a curly apostrophe: %s', (text) => {
    expect(hasUrgentWords(text)).toBe(false);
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
