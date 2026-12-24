// A small picture beside each thing to do, for someone who reads slowly. It shows what the line is about and
// is never the only sign. The lines may come from the AI, so a picture is chosen only when a plain word in the
// line names it. A line that says not to do something gets the plain mark: a glass of water beside "do not
// drink" would say the opposite to a person who goes by the pictures.

export type StepPicture = 'call' | 'medicine' | 'water' | 'temperature' | 'hospital' | 'doctor' | 'plain';

const DO_NOT =
  /\b(do not|don't|don’t|never|avoid|stop|without)\b|\b(na|mat|nahi)\s+\w+(ein|en|iye|o)\b|\bbachein\b|(^|\s)(न|ना|मत|नहीं)\s+\S+(ें|एँ|एं|िए|िये|ो)(?=[\s।,.]|$)|बचें/i;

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
  if (DO_NOT.test(line)) return 'plain';
  return NAMED.find(([, words]) => words.test(line))?.[0] ?? 'plain';
}
