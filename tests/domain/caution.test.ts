import { hasFeverWords, needsCaution } from '../../src/domain/caution';

const CAUTION = [
  'chest pain',
  'pain in the chest since morning',
  'chest feels tight',
  'short of breath on the stairs',
  'some difficulty breathing',
  'suddenly confused and not recognising family',
  'she cannot recognise us',
  'lower right stomach pain with vomiting and fever',
  'severe stomach ache',
  'sudden loss of vision',
  'blood in his stool',
  'he hit his head and has a headache',
  'fever and a stiff neck',
  '7 months pregnant with a headache',
  'chest pain, not eating much',
  'seene mein dard hai',
  'seene mein dard nahi ja raha',
  'saans lene mein thodi dikkat',
  'kisi ko pehchaan nahi rahe',
  'behki behki baatein kar rahe hain',
  'pet mein dard aur ulti',
  'potty mein khoon',
  'sir mein chot lagi hai',
  'सीने में दर्द है',
  'सीने में दर्द नहीं जा रहा',
  'साँस लेने में थोड़ी दिक्कत',
  'सांस फूल रही है',
  'किसी को पहचान नहीं रहे',
  'पेट में दर्द और उल्टी',
  'पेशाब में खून',
  'सिर में चोट लगी है',
];

const CALM = [
  'a mild cough',
  'headache',
  'tired',
  'stomach ache',
  'fever since last night',
  'no chest pain, just a cough',
  'without any chest pain',
  'no confusion',
  'blood test tomorrow',
  'blood pressure check',
  'seene mein dard nahi hai',
  'saans theek hai',
  'khoon ki jaanch karani hai',
  'halka bukhar hai',
  'pet mein dard',
  'सीने में दर्द नहीं है',
  'खून की जाँच करानी है',
  'हल्का बुखार है',
  'front of my head',
];

describe('needsCaution', () => {
  it.each(CAUTION)('%j needs a doctor to look', (text) => expect(needsCaution(text)).toBe(true));
  it.each(CALM)('%j does not', (text) => expect(needsCaution(text)).toBe(false));
});

describe('hasFeverWords', () => {
  it.each(['fever since morning', 'feverish', 'high temperature', 'bukhar hai', 'bukhaar', 'badan garam hai', 'बुखार है', 'fever, not eating'])(
    '%j is a fever',
    (text) => expect(hasFeverWords(text)).toBe(true),
  );
  it.each(['no fever', 'no fever but crying', 'bukhar nahi hai', 'बुखार नहीं है', 'crying a lot'])('%j is not', (text) =>
    expect(hasFeverWords(text)).toBe(false),
  );
});
