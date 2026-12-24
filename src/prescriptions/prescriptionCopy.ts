// Every word about prescriptions, in the app's language. Sukoon keeps what is on the paper as it was
// written and says nothing about the medicines.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const prescriptionCopy = (lang: Lang) => ({
  // The form
  add: say(lang, 'Add a prescription', 'पर्ची जोड़ें', 'Parchi jodein'),
  addHint: say(lang, 'From a past doctor visit', 'पहले डॉक्टर ने जो पर्ची दी थी', 'Pehle doctor ne jo parchi di thi'),
  correct: say(lang, 'Correct the prescription', 'पर्ची में सुधार करें', 'Parchi mein sudhaar karein'),
  whoFor: say(lang, 'Who is it for?', 'किसकी पर्ची है?', 'Kiski parchi hai?'),
  photo: say(lang, 'Photo of the prescription', 'पर्ची की फ़ोटो', 'Parchi ki photo'),
  takePhoto: say(lang, 'Take a photo', 'फ़ोटो खींचें', 'Photo kheenchein'),
  choosePhoto: say(lang, 'Choose from gallery', 'गैलरी से चुनें', 'Gallery se chunein'),
  removePhoto: say(lang, 'Remove photo', 'फ़ोटो हटाएँ', 'Photo hatayein'),
  doctor: say(lang, 'Doctor’s name', 'डॉक्टर का नाम', 'Doctor ka naam'),
  date: say(lang, 'Date of the visit', 'किस दिन दिखाया', 'Kis din dikhaya'),
  dateHint: say(lang, 'Day, month and year, like 12/10/2026', 'दिन, महीना और साल, जैसे 12/10/2026', 'Din, mahina aur saal, jaise 12/10/2026'),
  medicines: say(lang, 'Medicines written on it', 'पर्ची पर लिखी दवाएँ', 'Parchi par likhi dawaiyan'),
  medicinesHint: say(lang, 'Copy each name as it is written.', 'हर नाम वैसा ही लिखें जैसा पर्ची पर है।', 'Har naam waisa hi likhein jaisa parchi par hai.'),
  notes: say(lang, 'Anything else the doctor said', 'डॉक्टर ने और जो कहा', 'Doctor ne aur jo kaha'),
  save: say(lang, 'Save prescription', 'पर्ची सेव करें', 'Parchi save karein'),
  saveChanges: say(lang, 'Save changes', 'बदलाव सेव करें', 'Badlaav save karein'),
  saved: say(lang, 'Prescription saved', 'पर्ची सेव हो गई', 'Parchi save ho gayi'),
  optional: say(lang, 'Fill in what you can. Only who it is for and the date are needed.', 'जितना पता हो उतना भरें। सिर्फ़ किसकी है और तारीख़ ज़रूरी है।', 'Jitna pata ho utna bharein. Sirf kiski hai aur tareekh zaroori hai.'),

  // What is wrong
  chooseMember: say(lang, 'Choose who it is for.', 'बताएँ किसकी पर्ची है।', 'Batayein kiski parchi hai.'),
  badDate: say(
    lang,
    'Write the date like 12/10/2026. It cannot be in the future.',
    'तारीख़ ऐसे लिखें: 12/10/2026। आगे की तारीख़ नहीं चलेगी।',
    'Tareekh aise likhein: 12/10/2026. Aage ki tareekh nahi chalegi.',
  ),
  cameraRefused: say(
    lang,
    'The camera is off for Sukoon. Turn it on in your phone’s settings, or choose a photo.',
    'सुकून के लिए कैमरा बंद है। फ़ोन की सेटिंग में चालू करें, या फ़ोटो चुनें।',
    'Sukoon ke liye camera band hai. Phone ki setting mein chalu karein, ya photo chunein.',
  ),
  phoneSettings: say(lang, 'Open phone settings', 'फ़ोन की सेटिंग खोलें', 'Phone ki setting kholein'),
  photoFailed: say(lang, 'That photo did not work. Try another one.', 'यह फ़ोटो नहीं चली। दूसरी चुनें।', 'Yeh photo nahi chali. Doosri chunein.'),
  saveFailed: say(
    lang,
    'The prescription was not saved. Everything you wrote is still here. Please try again.',
    'पर्ची सेव नहीं हुई। आपका लिखा सब यहीं है। फिर से कोशिश करें।',
    'Parchi save nahi hui. Aapka likha sab yahin hai. Phir se koshish karein.',
  ),
  noMembers: say(
    lang,
    'Add a family member first, then you can add their prescription.',
    'पहले परिवार का सदस्य जोड़ें, फिर उनकी पर्ची जोड़ पाएँगे।',
    'Pehle parivaar ka sadasya jodein, phir unki parchi jod payenge.',
  ),
  addMember: say(lang, 'Add a family member', 'परिवार का सदस्य जोड़ें', 'Parivaar ka sadasya jodein'),
  photoBack: say(
    lang,
    'Your phone closed Sukoon for a moment. What you filled in is back.',
    'फ़ोन ने सुकून को थोड़ी देर के लिए बंद कर दिया था। आपका भरा हुआ वापस आ गया है।',
    'Phone ne Sukoon ko thodi der ke liye band kar diya tha. Aapka bhara hua wapas aa gaya hai.',
  ),

  // On a person's page
  title: say(lang, 'Prescriptions', 'पर्चियाँ', 'Parchiyan'),
  none: say(lang, 'No prescriptions yet.', 'अभी कोई पर्ची नहीं है।', 'Abhi koi parchi nahi hai.'),
  showAll: (n: number) => say(lang, `Show all ${n} prescriptions`, `सभी ${n} पर्चियाँ दिखाएँ`, `Sabhi ${n} parchiyan dikhayein`),
  withPhoto: say(lang, 'With a photo', 'फ़ोटो के साथ', 'Photo ke saath'),
  opens: say(lang, 'Opens the prescription', 'पर्ची खोलता है', 'Parchi kholta hai'),
  rowName: (date: string) => say(lang, `Prescription from ${date}`, `${date} की पर्ची`, `${date} ki parchi`),

  // One prescription
  one: say(lang, 'Prescription', 'पर्ची', 'Parchi'),
  forWhom: (name: string) => say(lang, `For ${name}`, `${name} के लिए`, `${name} ke liye`),
  asWritten: say(
    lang,
    'Shown as it was written down. Ask the doctor or pharmacist about any medicine.',
    'जैसा लिखा गया था, वैसा ही है। किसी भी दवा के बारे में डॉक्टर या दवा देने वाले से पूछें।',
    'Jaisa likha gaya tha, waisa hi hai. Kisi bhi dawa ke baare mein doctor ya dawa dene wale se poochhein.',
  ),
  noMedicines: say(lang, 'No medicines written down', 'कोई दवा नहीं लिखी गई', 'Koi dawa nahi likhi gayi'),
  notesShort: say(lang, 'What the doctor said', 'डॉक्टर ने जो कहा', 'Doctor ne jo kaha'),
  openPhoto: say(lang, 'Open the photo', 'फ़ोटो खोलें', 'Photo kholein'),
  photoGone: say(lang, 'The photo could not be opened.', 'फ़ोटो नहीं खुल पाई।', 'Photo nahi khul payi.'),
  edit: say(lang, 'Edit', 'बदलें', 'Badlein'),
  back: say(lang, 'Back', 'वापस', 'Wapas'),
  retry: say(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein'),
  failed: say(lang, 'We could not open this page.', 'यह पेज नहीं खुल पाया।', 'Yeh page nahi khul paya.'),
  missing: say(lang, 'This prescription is no longer in Sukoon.', 'यह पर्ची अब सुकून में नहीं है।', 'Yeh parchi ab Sukoon mein nahi hai.'),
  remove: say(lang, 'Delete this prescription', 'यह पर्ची हटाएँ', 'Yeh parchi hatayein'),
  removeTitle: say(lang, 'Delete this prescription?', 'यह पर्ची हटाएँ?', 'Yeh parchi hatayein?'),
  removeWhat: say(
    lang,
    'It goes from this phone with its photo. This cannot be undone.',
    'यह अपनी फ़ोटो के साथ फ़ोन से हट जाएगी और वापस नहीं आएगी।',
    'Yeh apni photo ke saath phone se hat jayegi aur wapas nahi aayegi.',
  ),
  removeYes: say(lang, 'Yes, delete', 'हाँ, हटाएँ', 'Haan, hatayein'),
  removeNo: say(lang, 'Keep it', 'रहने दें', 'Rehne dein'),
  removed: say(lang, 'Prescription deleted', 'पर्ची हट गई', 'Parchi hat gayi'),
  removeFailed: say(lang, 'Not deleted. Please try again.', 'नहीं हटी। फिर से कोशिश करें।', 'Nahi hati. Phir se koshish karein.'),

  // The photo, full size
  viewer: say(lang, 'Photo of the prescription, full size', 'पर्ची की फ़ोटो, पूरे आकार में', 'Parchi ki photo, poore aakar mein'),
  viewerHint: say(
    lang,
    'Pinch or tap twice to see it bigger.',
    'बड़ा देखने के लिए दो उँगलियों से फैलाएँ या दो बार टैप करें।',
    'Bada dekhne ke liye do ungliyon se phailayein ya do baar tap karein.',
  ),
  bigger: say(lang, 'Bigger', 'बड़ा करें', 'Bada karein'),
  smaller: say(lang, 'Smaller', 'छोटा करें', 'Chhota karein'),
  close: say(lang, 'Close', 'बंद करें', 'Band karein'),
});

export type PrescriptionCopy = ReturnType<typeof prescriptionCopy>;
