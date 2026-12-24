// A small picture beside each thing to do, for someone who reads slowly. It shows what the line is about and
// is never the only sign. The lines may come from the AI, so a picture is chosen only when a plain word in the
// line names it. A line with any "no" in it gets the plain mark, whatever the rest says: a glass of water beside
// "do not drink" would say the opposite to a person who goes by the pictures, and a plain mark too many does no
// harm.

export type StepPicture = 'call' | 'medicine' | 'water' | 'temperature' | 'hospital' | 'doctor' | 'plain';

const NEGATIVE = new Set(
  (
    'no not nothing none never cannot neither nor without dont avoid avoiding stop stopped skip ' +
    'na nahi nahin nahee naa mat bina band bachein bachen mana roko rokein ' +
    'न ना नहीं नही नहि मत बिना बग़ैर बगैर बंद बन्द बचें बचाएँ मना रोकें रोक'
  ).split(' '),
);

// "Unless the doctor has said to drink less" is the one "no" that leaves the line a thing to do.
const UNLESS_LESS = /कम पानी पीने को न कहा हो|kam paani peene ko na kaha ho/gi;

function saysNo(line: string): boolean {
  const words = line
    .replace(UNLESS_LESS, ' ')
    .replace(/’/g, "'")
    .toLowerCase()
    .split(/[^\p{L}\p{M}']+/u);
  return words.some((word) => NEGATIVE.has(word) || word.endsWith("n't"));
}

// In this order: "Ask a doctor before starting any medicine" is about the medicine.
const NAMED: [StepPicture, RegExp][] = [
  ['call', /\b(call|dial|ring|phone|milayein)\b|कॉल|मिलाएँ/i],
  ['medicine', /\b(medicines?|medications?|tablets?|dawa\w*)\b|दवा/i],
  ['water', /\b(water|fluids?|drink\w*|paani|pani)\b|पानी/i],
  ['temperature', /\b(temperature|thermometer|bukhar|fever)\b|बुख़ार|बुखार|तापमान/i],
  ['hospital', /\b(hospital|emergency|clinic|aspatal)\b|अस्पताल|इमरजेंसी/i],
  ['doctor', /\bdoctors?\b|डॉक्टर/i],
];

export function stepPicture(line: string): StepPicture {
  if (saysNo(line)) return 'plain';
  return NAMED.find(([, words]) => words.test(line))?.[0] ?? 'plain';
}
