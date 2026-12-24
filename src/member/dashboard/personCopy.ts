// The words of a person's page, in the app's language. What is noted is said as noted: nothing here
// guesses, and nothing about the family says what may happen.

import type { Lang } from '../../domain/types';
import { say } from '../../i18n/say';

export const personCopy = (lang: Lang) => ({
  back: say(lang, 'Back', 'वापस', 'Wapas'),
  edit: say(lang, 'Edit', 'बदलें', 'Badlein'),
  editHint: (name: string) => say(lang, `Changes what is noted about ${name}`, `${name} की जानकारी बदलता है`, `${name} ki jaankari badalta hai`),
  livedTo: (age: string) => say(lang, `Lived to ${age}`, `${age} की उम्र पाई`, `${age} ki umar payi`),

  chatHint: (name: string, self: boolean) =>
    self
      ? say(lang, 'Sukoon asks you a few simple questions', 'सुकून आपसे कुछ आसान सवाल पूछेगा', 'Sukoon aapse kuch aasaan sawaal poochhega')
      : say(
          lang,
          `Sukoon asks a few simple questions about ${name}`,
          `सुकून ${name} के बारे में कुछ आसान सवाल पूछेगा`,
          `Sukoon ${name} ke baare mein kuch aasaan sawaal poochhega`,
        ),

  // What a doctor asks for first
  doctorTitle: say(lang, 'If a doctor asks', 'डॉक्टर पूछें तो', 'Doctor poochhein toh'),
  memoryTitle: say(lang, 'Health, as noted', 'सेहत की दर्ज जानकारी', 'Sehat ki darj jaankari'),
  blood: say(lang, 'Blood group', 'ब्लड ग्रुप', 'Blood group'),
  allergies: say(lang, 'Allergies', 'एलर्जी', 'Allergy'),
  conditions: say(lang, 'Health conditions', 'बीमारियाँ', 'Bimariyan'),
  medicines: say(lang, 'Medicines, as noted', 'दवाएँ, जैसी लिखी हैं', 'Dawaiyan, jaisi likhi hain'),
  // Never "none": in a health record that reads as "has none", when nobody has written it down.
  notNoted: say(lang, 'Not noted yet', 'अभी नहीं लिखा', 'Abhi nahi likha'),
  nothingNoted: say(
    lang,
    'Nothing is noted yet. Doctors ask for the blood group, allergies, health conditions and medicines first.',
    'अभी कुछ नहीं लिखा है। डॉक्टर सबसे पहले ब्लड ग्रुप, एलर्जी, बीमारियाँ और दवाएँ पूछते हैं।',
    'Abhi kuch nahi likha hai. Doctor sabse pehle blood group, allergy, bimariyan aur dawaiyan poochhte hain.',
  ),
  addHealth: say(lang, 'Add health details', 'सेहत की जानकारी जोड़ें', 'Sehat ki jaankari jodein'),
  addRest: say(lang, 'Add what is missing', 'जो बाकी है, वह जोड़ें', 'Jo baaki hai, woh jodein'),

  // What runs in the family
  history: say(lang, 'Family history', 'परिवार की सेहत का इतिहास', 'Parivaar ki sehat ka itihas'),
  seeInTree: say(lang, 'See it in the family tree', 'पेड़ में देखें', 'Ped mein dekhein'),

  // Check-ins
  checkins: say(lang, 'Recent check-ins', 'हाल की बातचीत', 'Haal ki baatcheet'),
  allCheckins: say(lang, 'See all check-ins', 'सारी बातचीत देखें', 'Saari baatcheet dekhein'),

  // The rest
  more: say(lang, 'Other details', 'बाकी जानकारी', 'Baaki jaankari'),
  weight: say(lang, 'Weight', 'वज़न', 'Wazan'),
  kilos: (n: number) => say(lang, `${n} kg`, `${n} किलो`, `${n} kg`),
  height: say(lang, 'Height', 'लंबाई', 'Lambai'),
  centimetres: (n: number) => say(lang, `${n} cm`, `${n} सेमी`, `${n} cm`),
  gender: say(lang, 'Gender', 'लिंग', 'Gender'),
  born: say(lang, 'Born', 'जन्म', 'Janam'),
  vaccines: say(lang, 'Vaccination notes', 'टीकों की जानकारी', 'Teekon ki jaankari'),

  // When it cannot be read
  stale: say(lang, 'This page may be out of date.', 'यह जानकारी पुरानी हो सकती है।', 'Yeh jaankari purani ho sakti hai.'),
  retry: say(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein'),
  failed: say(lang, 'We could not open this page.', 'यह पेज नहीं खुल पाया।', 'Yeh page nahi khul paya.'),
  missing: say(lang, 'This person is no longer in Sukoon.', 'यह सदस्य अब सुकून में नहीं है।', 'Yeh sadasya ab Sukoon mein nahi hai.'),
});

export type PersonCopy = ReturnType<typeof personCopy>;
