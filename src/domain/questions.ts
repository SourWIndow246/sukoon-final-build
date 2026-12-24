// The eight-question practice interview, in English, Hindi and Hinglish.
// Ported from sukoon-android (src/assessment.mjs). The questions never say "you": the check-in is
// often about someone else, and an answer about the wrong person would change the light.
//
// The practice engine scores answers by the *position* of the chosen option, not by its
// text, so all three banks must offer the same options in the same order.
// tests/engine/questions.test.ts checks that.

import type { Lang } from './types';

export type Question = {
  message: string;
  /** Tap-to-answer choices, in a fixed order. Empty means the person types a free answer. */
  options: readonly string[];
};

const q = (message: string, options: string[] = []): Question => ({ message, options });

export const questionBanks: Record<Lang, readonly Question[]> = {
  English: [
    q(
      "Are there any emergency warning signs now: great trouble breathing, chest pain that won't go away, fainting, sudden weakness on one side, or bleeding that won't stop?",
      ['None of these', 'Yes · one of these', 'Not sure'],
    ),
    q('When did this start? Did it come on all at once or slowly?'),
    q('Where is the problem, and what does it feel like?'),
    q('How bad is it? Are the usual daily tasks still possible?', [
      'Mild · usual activities okay',
      'Moderate · resting more',
      'Severe · cannot manage',
    ]),
    q('Since it began, is it improving, staying the same, or getting worse?', [
      'Improving',
      'Staying the same',
      'Getting worse',
      'Not sure',
    ]),
    q('Is there anything else, such as fever or vomiting?', [
      'No other symptoms',
      'I will describe them',
      'Not sure',
    ]),
    q('Is eating, drinking and passing urine the same as usual?', [
      'All as usual',
      'Drinking or eating less',
      'Much less urine',
      'Not sure',
    ]),
    q(
      'Any health problems, medicines or allergies? Tell us about a recent injury, pregnancy or childbirth too.',
      ['Nothing like that', 'I will describe it', 'Not sure'],
    ),
  ],
  Hindi: [
    q(
      'क्या अभी साँस लेने में बहुत दिक्कत, सीने में लगातार दर्द, बेहोशी, शरीर की एक तरफ अचानक कमज़ोरी या खून बहना बंद न होने जैसी कोई बात है?',
      ['इनमें से कुछ नहीं', 'हाँ · इनमें से कोई बात है', 'पता नहीं'],
    ),
    q('यह कब शुरू हुआ? अचानक हुआ या धीरे-धीरे?'),
    q('तकलीफ़ कहाँ है और कैसी लग रही है?'),
    q('तकलीफ़ कितनी है? क्या रोज़ के काम हो पा रहे हैं?', [
      'हल्की · काम हो पा रहे हैं',
      'थोड़ी ज़्यादा · आराम चाहिए',
      'बहुत ज़्यादा · काम नहीं हो रहे',
    ]),
    q('शुरू होने के बाद से तकलीफ़ कम हुई, वैसी ही है या बढ़ रही है?', [
      'कम हो रही है',
      'वैसी ही है',
      'बढ़ रही है',
      'पता नहीं',
    ]),
    q('इसके अलावा बुखार, उल्टी या कोई और परेशानी है?', ['और कोई परेशानी नहीं', 'बताना है', 'पता नहीं']),
    q('खाना, पानी पीना और पेशाब पहले की तरह हो रहा है?', [
      'सब पहले जैसा',
      'खाना या पानी कम है',
      'पेशाब बहुत कम है',
      'पता नहीं',
    ]),
    q(
      'कोई पुरानी बीमारी, दवा या एलर्जी है? हाल में चोट लगी हो, प्रेगनेंसी हो या डिलीवरी हुई हो, तो वह भी बताएँ।',
      ['ऐसी कोई बात नहीं', 'बताना है', 'पता नहीं'],
    ),
  ],
  Hinglish: [
    q(
      'Kya abhi saans lene mein bahut dikkat, seene mein lagataar dard, behoshi, shareer ki ek taraf achanak kamzori, ya khoon behna band na hone jaisi koi baat hai?',
      ['Inmein se kuch nahi', 'Haan · inmein se koi baat hai', 'Pata nahi'],
    ),
    q('Yeh kab shuru hua? Achanak hua ya dheere-dheere?'),
    q('Takleef kahan hai aur kaisi lag rahi hai?'),
    q('Takleef kitni hai? Kya roz ke kaam ho paa rahe hain?', [
      'Halki · kaam ho rahe hain',
      'Thodi zyada · aaram chahiye',
      'Bahut zyada · kaam nahi ho rahe',
    ]),
    q('Shuru hone ke baad se takleef kam hui, waisi hi hai ya badh rahi hai?', [
      'Kam ho rahi hai',
      'Waisi hi hai',
      'Badh rahi hai',
      'Pata nahi',
    ]),
    q('Iske alawa bukhar, ulti ya koi aur pareshani hai?', ['Aur koi pareshani nahi', 'Batana hai', 'Pata nahi']),
    q('Khana, paani peena aur peshab pehle ki tarah ho raha hai?', [
      'Sab pehle jaisa',
      'Khana ya paani kam hai',
      'Peshab bahut kam hai',
      'Pata nahi',
    ]),
    q(
      'Koi purani bimari, dawa ya allergy hai? Haal mein chot lagi ho, pregnancy ho ya delivery hui ho, toh woh bhi batayein.',
      ['Aisi koi baat nahi', 'Batana hai', 'Pata nahi'],
    ),
  ],
};

/** How many questions the practice interview asks before it gives a result. */
export const QUESTION_COUNT = questionBanks.English.length;

/**
 * Option texts the app used to show, by question and then option. An unfinished check-in is replayed
 * from its saved replies, so an answer given in the old words must still be the same option.
 */
const OLD_OPTIONS: Record<number, Record<number, readonly string[]>> = {
  3: { 0: ['हल्की · काम कर पा रहे हैं'] },
  5: { 1: ['बताता हूँ', 'Batata hoon'] },
  7: { 0: ['No known additional history'], 1: ['बताता हूँ', 'Batata hoon'] },
};

const plain = (text: string) => text.trim().toLowerCase();

/** The language of the question bank a tapped answer came from, or null when the text is no bank's option. */
export function optionLanguage(text: string): Lang | null {
  const wanted = plain(text);
  for (const [lang, bank] of Object.entries(questionBanks) as [Lang, readonly Question[]][]) {
    if (bank.some(({ options }) => options.some((option) => plain(option) === wanted))) return lang;
  }
  return null;
}

/**
 * Which option of question `questionIndex` (0-based) a reply is, or -1 when it is none of them.
 * The reply must equal an option's text exactly, ignoring case and surrounding spaces; an
 * option of any language counts, so the answer is the same however the question was asked, and so do
 * the texts an option had before.
 */
export function findOptionIndex(questionIndex: number, text: string): number {
  const wanted = plain(text);
  if (wanted === '') return -1;
  for (const bank of Object.values(questionBanks)) {
    const options = bank[questionIndex]?.options ?? [];
    const found = options.findIndex((option) => plain(option) === wanted);
    if (found !== -1) return found;
  }
  for (const [index, texts] of Object.entries(OLD_OPTIONS[questionIndex] ?? {})) {
    if (texts.some((old) => plain(old) === wanted)) return Number(index);
  }
  return -1;
}
