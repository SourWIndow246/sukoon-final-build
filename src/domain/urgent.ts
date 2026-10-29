// Emergency-wording backstop. It is a safety net for the practice chat and check-ins,
// not a clinical decision engine and not the complete safety screen. It deliberately
// catches only clear danger; generic chest pain or a named disease needs a person
// (or a model) to judge the context.
// Ported from sukoon-android (src/policy.mjs). The wording is unchanged; what is new is that
// the text is Unicode-normalised first, curly apostrophes are read as plain ones, and the
// Hindi words that carry a nasal mark accept either mark.

/**
 * Remove explicit, local denials ("no chest pain", "chest pain nahi hai") so they
 * are not read as symptoms. Only a denial directly followed by a pause or by
 * "but", "and" or "or" is removed. Uncertainty ("not sure"), "no longer" and an
 * unknown history are never treated as the symptom being absent.
 */
export function positiveSymptomText(text: string): string {
  return (
    text
      // "no / without / denies" + symptom, at the end of a clause:
      //   "no chest pain", "denies fever.", "without cough, but ..."
      .replace(
        /\b(?:no|without|deny|denies|denying)\s+(?:any\s+)?(?:chest pain|shortness of breath|breathing difficulty|fever|cough|headache|vomiting|bleeding|weakness|seizures?)(?=\s*(?:[,.!?;]|$|but\b|and\b|or\b))/gi,
        ' ',
      )
      // Hinglish: "chest pain nahi hai", "fever is absent"
      .replace(
        /\b(?:chest pain|fever|cough|headache|vomiting)\s+(?:is\s+)?(?:absent|nahi hai|nahin hai)\b/gi,
        ' ',
      )
  );
}

/**
 * Wording that signals an emergency. The fragments are joined with "|" below and
 * matched case-insensitively. `[^.!?]*` links two phrases inside one sentence only.
 */
const URGENT_FRAGMENTS: RegExp[] = [
  // Breathing
  /can't breathe/,
  /cannot breathe/,
  /struggling to breathe/,
  /severe\s+(?:trouble|difficulty)\s+breathing/,
  /severe\s+(?:shortness of breath|breathlessness)/,
  /saans nahi/, // "no breath" (Hinglish)
  /saans nahin/,
  /सा[\u0901\u0902]स नही[\u0901\u0902]/, // "no breath" (Hindi)

  // Chest pain, only when it persists or comes with other warning signs
  /persistent chest pain/,
  /chest pain[^.!?]*(?:sweat|breathless|spreading)/,

  // Unconscious or not waking
  /unconscious/,
  /behosh/, // "unconscious" (Hinglish)
  /बेहोश/, // "unconscious" (Hindi)
  /not waking/,

  // Blue lips, seizure, one-sided weakness
  /blue lips/,
  /having a seizure/,
  /one.side[^.!?]*weak/,

  // Self-harm
  /suicid/,
  /self.harm/,

  // Bleeding that will not stop, or heavy bleeding
  /bleeding[^.!?]*(?:won't stop|will not stop|doesn't stop|cannot stop|can't stop)/,
  /(?:heavy|uncontrollable)\s+bleeding/,
  /खून[^.!?]*(?:रुक नही[\u0901\u0902]|नही[\u0901\u0902] रुक)/, // "blood will not stop" (Hindi)

  // Sudden severe symptoms
  /worst headache/,
  /sudden[^.!?]*weakness/,
  /sudden\s+(?:severe|worst)\s+headache/,
];

const URGENT = new RegExp(URGENT_FRAGMENTS.map((fragment) => fragment.source).join('|'), 'i');

/**
 * True when the text describes a clear emergency, such as "I cannot breathe" or
 * "saans nahi aa rahi". Denials ("no chest pain", "behosh nahi hai") do not count,
 * but a denial next to a real danger does ("no fever but I cannot breathe").
 */
export function hasUrgentWords(text: string): boolean {
  // Compose combining marks into one standard form, so the same word typed two ways compares equal.
  // Phone keyboards also type curly apostrophes (U+2019, sometimes U+2018) where the patterns
  // below use a plain one, so "can't breathe" typed that way would slip through without this.
  const plain = text.normalize('NFC').replace(/[\u2018\u2019]/g, "'");
  const symptoms = positiveSymptomText(plain)
    // "not unconscious", "never having a seizure", "not struggling to breathe"
    .replace(/\b(?:not|never)\s+(?:unconscious|having a seizure|struggling to breathe)\b/gi, ' ')
    // "behosh nahi hai" (Hinglish): not unconscious
    .replace(/\bbehosh\s+(?:nahi|nahin)(?:\s+(?:hai|hoon))?\b/gi, ' ')
    // "बेहोश नहीं" (Hindi): not unconscious
    .replace(/बेहोश\s+नही[\u0901\u0902]/g, ' ');
  return URGENT.test(symptoms);
}
