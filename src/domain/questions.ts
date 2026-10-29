// The eight-question practice interview, in English, Hindi and Hinglish.
// Ported from sukoon-android (src/assessment.mjs); the wording is unchanged.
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
    q('Where do you feel the problem, and what does it feel like?'),
    q('How bad is it? Can you do your usual daily tasks?', [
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
    q('Have you noticed anything else, such as a fever or being sick?', [
      'No other symptoms',
      'I will describe them',
      'Not sure',
    ]),
    q('How are drinking, eating and passing urine compared with usual?', [
      'All as usual',
      'Drinking or eating less',
      'Much less urine',
      'Not sure',
    ]),
    q(
      'Do you have any health problems, take medicines, or have allergies? Tell us about any recent injury, pregnancy or childbirth too.',
      ['No known additional history', 'I will describe it', 'Not sure'],
    ),
  ],
  Hindi: [
    q(
      'क्या अभी साँस लेने में बहुत दिक्कत, सीने में लगातार दर्द, बेहोशी, शरीर की एक तरफ अचानक कमज़ोरी या खून बहना बंद न होने जैसी कोई बात है?',
      ['इनमें से कुछ नहीं', 'हाँ · इनमें से कोई बात है', 'पता नहीं'],
    ),
    q('यह कब शुरू हुआ? अचानक हुआ या धीरे-धीरे?'),
    q('तकलीफ़ कहाँ है और कैसी लग रही है?'),
    q('तकलीफ़ कितनी है? क्या रोज़ के काम कर पा रहे हैं?', [
      'हल्की · काम कर पा रहे हैं',
      'थोड़ी ज़्यादा · आराम चाहिए',
      'बहुत ज़्यादा · काम नहीं हो रहे',
    ]),
    q('शुरू होने के बाद से तकलीफ़ कम हुई, वैसी ही है या बढ़ रही है?', [
      'कम हो रही है',
      'वैसी ही है',
      'बढ़ रही है',
      'पता नहीं',
    ]),
    q('इसके अलावा बुखार, उल्टी या कोई और परेशानी है?', ['और कोई परेशानी नहीं', 'बताता हूँ', 'पता नहीं']),
    q('खाना, पानी पीना और पेशाब पहले की तरह हो रहा है?', [
      'सब पहले जैसा',
      'खाना या पानी कम है',
      'पेशाब बहुत कम है',
      'पता नहीं',
    ]),
    q(
      'कोई पुरानी बीमारी, दवा या एलर्जी है? हाल की चोट, गर्भ में बच्चा होने या हाल में बच्चा पैदा होने की बात भी बताएँ।',
      ['ऐसी कोई बात नहीं', 'बताता हूँ', 'पता नहीं'],
    ),
  ],
  Hinglish: [
    q(
      'Kya abhi saans lene mein bahut dikkat, seene mein lagataar dard, behoshi, shareer ki ek taraf achanak kamzori, ya khoon behna band na hone jaisi koi baat hai?',
      ['Inmein se kuch nahi', 'Haan · inmein se koi baat hai', 'Pata nahi'],
    ),
    q('Yeh kab shuru hua? Achanak hua ya dheere-dheere?'),
    q('Takleef kahan hai aur kaisi lag rahi hai?'),
    q('Takleef kitni hai? Kya roz ke kaam kar paa rahe hain?', [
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
    q('Iske alawa bukhar, ulti ya koi aur pareshani hai?', ['Aur koi pareshani nahi', 'Batata hoon', 'Pata nahi']),
    q('Khana, paani peena aur peshab pehle ki tarah ho raha hai?', [
      'Sab pehle jaisa',
      'Khana ya paani kam hai',
      'Peshab bahut kam hai',
      'Pata nahi',
    ]),
    q(
      'Koi purani bimari, dawa ya allergy hai? Haal ki chot, pet mein bachcha hone ya haal mein bachcha paida hone ki baat bhi batayein.',
      ['Aisi koi baat nahi', 'Batata hoon', 'Pata nahi'],
    ),
  ],
};

/** How many questions the practice interview asks before it gives a result. */
export const QUESTION_COUNT = questionBanks.English.length;

/**
 * Which option of question `questionIndex` (0-based) a reply is, or -1 when it is none of them.
 * The reply must equal an option's text exactly, ignoring case and surrounding spaces; an
 * option of any language counts, so the answer is the same however the question was asked.
 */
export function findOptionIndex(questionIndex: number, text: string): number {
  const wanted = text.trim().toLowerCase();
  if (wanted === '') return -1;
  for (const bank of Object.values(questionBanks)) {
    const options = bank[questionIndex]?.options ?? [];
    const found = options.findIndex((option) => option.toLowerCase() === wanted);
    if (found !== -1) return found;
  }
  return -1;
}
