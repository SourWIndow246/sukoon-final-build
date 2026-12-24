// The words the care chat says that are not questions: the opening line, the closing line,
// and the practice result for each traffic light, in English, Hindi and Hinglish.
//
// The red result and the Hindi / Hinglish wording are ported from sukoon-android
// (src/careCopy.mjs). A result is guidance only: it names no illness, quotes no
// probability and gives no medicine dose.

import { pick } from '../i18n/say';
import { formatDay } from './dateText';
import { lightLabel } from './lightWords';
import { timeAgo } from './timeAgo';
import type { Weather } from '../weather/weather';
import type { Lang, Light, Member, TriageSuggestion } from './types';

/** A complaint longer than this is cut and ends with "…" in the opening line. */
const MAX_COMPLAINT_CHARS = 80;

/** What the opening line needs to know about the person's latest prescription. */
export type PrescriptionMention = { visitDate: string; doctor: string };

/** What the opening line needs to know about the person's last check-in. */
export type PreviousCheckin = { endedAt: string; complaint: string };

/** One line, at most MAX_COMPLAINT_CHARS characters, ending in "…" when it was cut. */
function shortComplaint(complaint: string): string {
  const oneLine = complaint.replace(/\s+/g, ' ').trim();
  const chars = Array.from(oneLine); // by character, so an emoji is never cut in half
  if (chars.length <= MAX_COMPLAINT_CHARS) return oneLine;
  return `${chars.slice(0, MAX_COMPLAINT_CHARS).join('').trimEnd()}…`;
}

/**
 * The first thing the chat says. Time-aware: with a usable previous check-in it first recalls what
 * the person said and how long ago. Then the weather and the latest prescription, if any, and last
 * the question, so what a reader has to answer is the last thing they read.
 */
export function openingMessage(
  name: string,
  previous: PreviousCheckin | undefined,
  now: Date,
  lang: Lang,
  weather?: Weather,
  prescription?: PrescriptionMention,
): string {
  const { recall, question } = openingParts(name, previous, now, lang);
  return [
    recall,
    weather === undefined ? '' : weatherLine(weather, lang),
    prescription === undefined ? '' : prescriptionLine(prescription, lang),
    question,
  ]
    .filter((part) => part !== '')
    .join(' ');
}

/** The opening without the weather and prescription: a recall of the last check-in (if usable), then the question. */
function openingParts(
  name: string,
  previous: PreviousCheckin | undefined,
  now: Date,
  lang: Lang,
): { recall: string; question: string } {
  const endedAt = previous ? new Date(previous.endedAt) : undefined;
  const complaint = previous ? shortComplaint(previous.complaint) : '';

  if (previous && endedAt && !Number.isNaN(endedAt.getTime()) && complaint !== '') {
    const ago = timeAgo(endedAt, now, lang);
    const Ago = ago.charAt(0).toUpperCase() + ago.slice(1); // Devanagari has no capitals, so it is unchanged
    return {
      recall: pick(
        lang,
        `${Ago} you told me about ${name}: "${complaint}".`,
        `${Ago} आपने ${name} के बारे में बताया था: "${complaint}"।`,
        `${Ago} aapne ${name} ke baare mein bataya tha: "${complaint}".`,
      ),
      question: pick(
        lang,
        'How is that now, and what is the trouble today?',
        'वह तकलीफ़ अब कैसी है, और आज क्या परेशानी है?',
        'Woh takleef ab kaisi hai, aur aaj kya pareshani hai?',
      ),
    };
  }

  return {
    recall: '',
    question: pick(
      lang,
      `Let's talk. What is troubling ${name} today?`,
      `आइए बात करें। ${name} को आज क्या तकलीफ़ है?`,
      `Aaiye baat karein. ${name} ko aaj kya takleef hai?`,
    ),
  };
}

/** Where the weather is mentioned: in the opening line, on the result and in the doctor's PDF. */
export function weatherLine(w: Weather, lang: Lang): string {
  return pick(
    lang,
    `Weather near you now: ${w.tempC}°C, feels like ${w.feelsLikeC}°C.`,
    `आपके यहाँ अभी ${w.tempC}°C है, ${w.feelsLikeC}°C जैसा लग रहा है।`,
    `Aapke yahan abhi ${w.tempC}°C hai, ${w.feelsLikeC}°C jaisa lag raha hai.`,
  );
}

/**
 * Says the latest prescription is in the app, by doctor and date only: never what is on it. The
 * doctor is optional; the date is the visit's day, as formatDate prints it.
 *
 * The date stays "12 Oct 2026" in Hindi too. src/ai/nameFilter.ts finds the doctor's name to take out of
 * what goes to the AI by this sentence's exact shape, so its words and date change only together with
 * that filter.
 */
export function prescriptionLine(p: PrescriptionMention, lang: Lang): string {
  const doctor = p.doctor.trim();
  const date = formatDay(p.visitDate);
  if (doctor === '') {
    return pick(
      lang,
      `I can see the prescription from the visit on ${date}.`,
      `मुझे ${date} की विज़िट वाली पर्ची दिख रही है।`,
      `Mujhe ${date} ki visit wali parchi dikh rahi hai.`,
    );
  }
  return pick(
    lang,
    `I can see the prescription from ${doctor} on ${date}.`,
    `मुझे ${date} की ${doctor} वाली पर्ची दिख रही है।`,
    `Mujhe ${date} ki ${doctor} wali parchi dikh rahi hai.`,
  );
}

/** First thing to do at home or to watch for when the day is very hot. Not a medicine or a dose. */
export function heatTip(lang: Lang): string {
  return pick(
    lang,
    'It is very hot today: keep drinking water and stay in the shade.',
    'आज बहुत गर्मी है: पानी पीते रहें और छाँव में रहें।',
    'Aaj bahut garmi hai: paani peete rahein aur chhaon mein rahein.',
  );
}

/** The same for a cold day. */
export function coldTip(lang: Lang): string {
  return pick(
    lang,
    'It is cold today: keep warm and drink warm fluids.',
    'आज ठंड है: गरम कपड़े पहनें और गरम चीज़ें पिएँ।',
    'Aaj thand hai: garam kapde pehnein aur garam cheezein piyein.',
  );
}

/** The line that comes with the result, after the last question or an emergency. */
export function closingMessage(light: Light, lang: Lang): string {
  if (light === 'red') {
    return pick(
      lang,
      'This may be urgent. Please read what to do right now.',
      'यह गंभीर हो सकता है। अभी क्या करना है, नीचे पढ़ें।',
      'Yeh serious ho sakta hai. Abhi kya karna hai, neeche padhein.',
    );
  }
  return pick(
    lang,
    'Thank you. Here is what to do next.',
    'धन्यवाद। अब आगे क्या करना है, यह देखिए।',
    'Dhanyavaad. Ab aage kya karna hai, yeh dekhiye.',
  );
}

/**
 * Asked with the emergency question's buttons again when a typed reply to it is neither a clear no
 * nor a yes.
 */
export function pleaseTapLine(lang: Lang): string {
  return pick(
    lang,
    'Please tap the answer that fits.',
    'कृपया जो जवाब सही हो, उस पर टैप करें।',
    'Kripya jo jawab sahi ho, us par tap karein.',
  );
}

/** Asked with a scored question's buttons again when a typed reply matches none of them. */
export function pleaseTapBestLine(lang: Lang): string {
  return pick(
    lang,
    'Please tap the answer that fits best.',
    'कृपया जो जवाब सबसे सही हो, उस पर टैप करें।',
    'Kripya jo jawab sabse sahi ho, us par tap karein.',
  );
}

/** Asked once when a baby under one has a fever: under 3 months it is an emergency. Yes is first, then No. */
export function infantAgeQuestion(lang: Lang): { message: string; options: string[] } {
  return {
    message: pick(
      lang,
      'Is the baby less than 3 months old?',
      'क्या बच्चा 3 महीने से छोटा है?',
      'Kya bachcha 3 mahine se chhota hai?',
    ),
    options: pick(lang, ['Yes', 'No'], ['हाँ', 'नहीं'], ['Haan', 'Nahi']),
  };
}

/** Asked after "I will describe them / it": the next reply is the description. */
export function ownWordsLine(lang: Lang): string {
  return pick(lang, 'Please tell me in your own words.', 'कृपया अपने शब्दों में बताइए।', 'Kripya apne shabdon mein bataiye.');
}

/**
 * The first thing to do on a red result that came from words about ending one's life: the free
 * national mental-health helpline (Tele-MANAS), or 112.
 */
export function selfHarmLine(lang: Lang): string {
  return pick(
    lang,
    'If you are thinking of ending your life, call Tele-MANAS 14416 (free, 24\u00D77) or 112.',
    'अगर आप अपनी जान लेने की सोच रहे हैं, तो टेली-मानस 14416 (मुफ\u093C्त, 24\u00D77) या 112 पर कॉल करें।',
    'Agar aap apni jaan lene ki soch rahe hain, toh Tele-MANAS 14416 (muft, 24\u00D77) ya 112 par call karein.',
  );
}

/**
 * Red: get help now. Used for a clear emergency and for answers that add up to red. When the
 * emergency was words about ending one's life (`selfHarm`), the Tele-MANAS line comes first.
 */
export function emergencyResult(lang: Lang, selfHarm = false): TriageSuggestion {
  const result = redResult(lang);
  return selfHarm ? { ...result, doNow: [selfHarmLine(lang), ...result.doNow] } : result;
}

function redResult(lang: Lang): TriageSuggestion {
  return {
    light: 'red',
    heading: pick(lang, 'Get urgent help now', 'तुरंत मदद लें', 'Turant madad lein'),
    reasons: [
      pick(
        lang,
        'From what you have told me, this may need urgent help. Please do not wait.',
        'आपकी बात से लगता है कि तुरंत मदद की ज़रूरत हो सकती है। इंतज़ार न करें।',
        'Aapki baat se lagta hai ki turant madad ki zaroorat ho sakti hai. Intezaar na karein.',
      ),
    ],
    doNow: pick(
      lang,
      [
        'Call 112 in India, or your local emergency number.',
        'Ask someone to stay with you and help you reach emergency care.',
        'Take your medication list and medical records if readily available.',
      ],
      [
        'भारत में 112 पर कॉल करें। दूसरे देश में हों तो वहाँ का इमरजेंसी नंबर मिलाएँ।',
        'किसी को अपने पास बुलाएँ और अस्पताल पहुँचने में मदद लें।',
        'दवाओं की सूची और रिपोर्ट पास हों तो साथ ले जाएँ।',
      ],
      [
        'Bharat mein 112 par call karein. Doosre desh mein hon toh wahan ka emergency number milayein.',
        'Kisi ko apne paas bulayein aur hospital pahunchne mein madad lein.',
        'Dawaon ki list aur report paas hon toh saath le jayein.',
      ],
    ),
    watchFor: [
      pick(
        lang,
        'Do not wait for symptoms to get worse before seeking help.',
        'तकलीफ़ बढ़ने का इंतज़ार न करें।',
        'Takleef badhne ka intezaar na karein.',
      ),
    ],
    howToWatch: [],
    doctor: pick(lang, 'Emergency department', 'अस्पताल की इमरजेंसी', 'Hospital ki emergency'),
    practice: true,
  };
}

/** The kind of doctor to see: a children's doctor for a child. */
function doctorFor(lang: Lang, member: Pick<Member, 'kind'>): string {
  if (member.kind === 'Child') {
    return pick(lang, "Children's doctor", 'बच्चों के डॉक्टर', 'Bachchon ke doctor');
  }
  return pick(lang, 'Doctor', 'डॉक्टर', 'Doctor');
}

/** Says plainly that this result came from the practice conversation. */
function practiceNote(lang: Lang): string {
  return pick(
    lang,
    'This is a practice conversation, so this result is only a sample. It is not a medical assessment.',
    'यह एक अभ्यास बातचीत है, इसलिए यह नतीजा सिर्फ़ एक नमूना है। यह डॉक्टर जैसी जाँच नहीं है।',
    'Yeh ek practice baatcheet hai, isliye yeh nateeja sirf ek namoona hai. Yeh doctor jaisi jaanch nahi hai.',
  );
}

/** Advice shared by green and yellow: keep drinking as usual, and ask before any medicine. */
function fluidsAdvice(lang: Lang): string {
  return pick(
    lang,
    'Drink your usual fluids, unless your doctor has asked you to limit them.',
    'पहले की तरह पानी पिएँ, जब तक डॉक्टर ने कम पानी पीने को न कहा हो।',
    'Pehle ki tarah paani piyein, jab tak doctor ne kam paani peene ko na kaha ho.',
  );
}

function medicineAdvice(lang: Lang): string {
  return pick(
    lang,
    'Ask a doctor or pharmacist before starting any medicine.',
    'कोई भी दवा शुरू करने से पहले डॉक्टर या केमिस्ट से पूछें।',
    'Koi bhi dawa shuru karne se pehle doctor ya chemist se poochhein.',
  );
}

function urgentSigns(lang: Lang): string {
  return pick(
    lang,
    'Get help right away for trouble breathing, chest pain, fainting or sudden weakness.',
    'साँस लेने में दिक्कत, सीने में दर्द, बेहोशी या अचानक कमज़ोरी हो तो तुरंत मदद लें।',
    'Saans lene mein dikkat, seene mein dard, behoshi ya achanak kamzori ho toh turant madad lein.',
  );
}

/** Green: look after them at home and know what would change that. */
function greenResult(lang: Lang, member: Pick<Member, 'kind'>): TriageSuggestion {
  return {
    light: 'green',
    heading: lightLabel('green', lang), // the light's one name, as on every other screen
    reasons: [
      pick(
        lang,
        'From your answers, nothing here points to an urgent problem right now.',
        'आपके जवाबों में अभी कोई गंभीर बात नहीं दिखी।',
        'Aapke jawabon mein abhi koi serious baat nahi dikhi.',
      ),
      practiceNote(lang),
    ],
    doNow: [
      pick(
        lang,
        'Rest, and notice any change in the symptoms.',
        'आराम करें और ध्यान रखें कि तकलीफ़ बदल तो नहीं रही।',
        'Aaram karein aur dhyan rakhein ki takleef badal toh nahi rahi.',
      ),
      fluidsAdvice(lang),
      medicineAdvice(lang),
    ],
    watchFor: [
      urgentSigns(lang),
      pick(
        lang,
        'Speak to a doctor if symptoms stay, get worse, or worry you.',
        'तकलीफ़ बनी रहे, बढ़े या चिंता हो तो डॉक्टर से बात करें।',
        'Takleef bani rahe, badhe ya chinta ho toh doctor se baat karein.',
      ),
    ],
    howToWatch: [],
    doctor: doctorFor(lang, member),
    practice: true,
  };
}

/** Yellow: keep watching, here is how, and see a doctor within a day if it does not settle. */
function yellowResult(lang: Lang, member: Pick<Member, 'kind'>): TriageSuggestion {
  return {
    light: 'yellow',
    heading: pick(
      lang,
      'Watch closely and talk to a doctor',
      'नज़र रखें और डॉक्टर से बात करें',
      'Nazar rakhein aur doctor se baat karein',
    ),
    reasons: [
      pick(
        lang,
        'Some of your answers mean this is worth watching closely, though nothing points to an emergency right now.',
        'आपके कुछ जवाबों से लगता है कि इस पर नज़र रखना ज़रूरी है, हालाँकि अभी कोई इमरजेंसी नहीं लग रही।',
        'Aapke kuch jawabon se lagta hai ki is par nazar rakhna zaroori hai, haalaanki abhi koi emergency nahi lag rahi.',
      ),
      practiceNote(lang),
    ],
    doNow: [
      pick(
        lang,
        'Speak to a doctor about the symptoms.',
        'इस तकलीफ़ के बारे में डॉक्टर से बात करें।',
        'Is takleef ke baare mein doctor se baat karein.',
      ),
      fluidsAdvice(lang),
      medicineAdvice(lang),
    ],
    watchFor: [
      pick(
        lang,
        'See a doctor within 24 hours if the symptoms are not getting better, get worse, or new ones appear.',
        'अगर तकलीफ़ कम न हो, बढ़े या कोई नई परेशानी आए, तो 24 घंटे के अंदर डॉक्टर को दिखाएँ।',
        'Agar takleef kam na ho, badhe ya koi nayi pareshani aaye, toh 24 ghante ke andar doctor ko dikhayein.',
      ),
      urgentSigns(lang),
    ],
    howToWatch: [
      pick(
        lang,
        'Check the temperature every 4 hours and note it down.',
        'हर 4 घंटे में बुखार नापें और लिख लें।',
        'Har 4 ghante mein bukhar naapein aur likh lein.',
      ),
      pick(
        lang,
        'Note how much they drink and how often they pass urine.',
        'कितना पानी पिया और कितनी बार पेशाब हुआ, यह लिख लें।',
        'Kitna paani piya aur kitni baar peshab hua, yeh likh lein.',
      ),
      pick(
        lang,
        'Note whether the symptoms are getting better, staying the same or getting worse.',
        'देखें कि तकलीफ़ कम हो रही है, वैसी ही है या बढ़ रही है।',
        'Dekhein ki takleef kam ho rahi hai, waisi hi hai ya badh rahi hai.',
      ),
    ],
    doctor: doctorFor(lang, member),
    practice: true,
  };
}

/**
 * The result of a practice conversation for a light. Always `practice: true`.
 * Red is the emergency result; green and yellow use the person's age group for the doctor.
 */
export function practiceResult(light: Light, lang: Lang, member: Pick<Member, 'kind'>): TriageSuggestion {
  if (light === 'red') return emergencyResult(lang);
  return light === 'yellow' ? yellowResult(lang, member) : greenResult(lang, member);
}
