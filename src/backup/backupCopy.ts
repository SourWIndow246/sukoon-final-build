// The words of backing up and restoring, in the app's language.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';
import type { BackupContents } from './snapshot';

export const backupTitle = (lang: Lang) => say(lang, 'Backup', 'बैकअप', 'Backup');
export const backupHint = (lang: Lang) =>
  say(
    lang,
    "A backup is one locked file with your family's records. Keep it in Drive or send it to yourself, to bring them to a new phone.",
    'बैकअप एक लॉक की हुई फ़ाइल है, जिसमें परिवार का रिकॉर्ड होता है। इसे Drive में रखें या खुद को भेजें, ताकि नए फ़ोन पर रिकॉर्ड वापस ला सकें।',
    'Backup ek lock ki hui file hai, jismein parivaar ka record hota hai. Ise Drive mein rakhein ya khud ko bhejein, taaki naye phone par record wapas la sakein.',
  );
export const makeBackup = (lang: Lang) => say(lang, 'Back up family records', 'परिवार के रिकॉर्ड का बैकअप लें', 'Parivaar ke record ka backup lein');
export const restoreBackup = (lang: Lang) => say(lang, 'Bring back a backup', 'बैकअप वापस लाएँ', 'Backup wapas layein');

export const password = (lang: Lang) => say(lang, 'Backup password', 'बैकअप का पासवर्ड', 'Backup ka password');
export const passwordHelp = (lang: Lang) =>
  say(
    lang,
    'At least 8 letters. Three or four everyday words together are strong, and easy to remember.',
    'कम से कम 8 अक्षर। रोज़ के तीन-चार शब्द साथ में मज़बूत भी होते हैं, और याद भी रहते हैं।',
    'Kam se kam 8 akshar. Roz ke teen-chaar shabd saath mein mazboot bhi hote hain, aur yaad bhi rehte hain.',
  );
export const passwordAgain = (lang: Lang) => say(lang, 'Type the password again', 'पासवर्ड फिर से लिखें', 'Password phir se likhein');
export const passwordWarning = (lang: Lang) =>
  say(
    lang,
    'If you forget this password, nobody can open the backup, not even Sukoon.',
    'यह पासवर्ड भूल गए तो बैकअप कोई नहीं खोल सकता, सुकून भी नहीं।',
    'Yeh password bhool gaye toh backup koi nahi khol sakta, Sukoon bhi nahi.',
  );
export const showPassword = (lang: Lang) => say(lang, 'Show the password', 'पासवर्ड दिखाएँ', 'Password dikhayein');
export const hidePassword = (lang: Lang) => say(lang, 'Hide the password', 'पासवर्ड छिपाएँ', 'Password chhupayein');
export const passwordShort = (lang: Lang) => say(lang, 'Use at least 8 letters.', 'कम से कम 8 अक्षर रखें।', 'Kam se kam 8 akshar rakhein.');
export const passwordEasy = (lang: Lang) =>
  say(
    lang,
    'This one is easy to guess: a common word, only numbers, or keys in a row. Try three or four words together.',
    'इसका अंदाज़ा लगाना आसान है: आम शब्द है, सिर्फ़ नंबर हैं, या एक के बाद एक बटन। तीन-चार शब्द साथ में लिखकर देखें।',
    'Iska andaza lagana aasaan hai: aam shabd hai, sirf number hain, ya ek ke baad ek button. Teen-chaar shabd saath mein likhkar dekhein.',
  );
export const passwordMismatch = (lang: Lang) =>
  say(lang, 'The two passwords are not the same.', 'दोनों पासवर्ड एक जैसे नहीं हैं।', 'Dono password ek jaise nahi hain.');
export const lockAndShare = (lang: Lang) =>
  say(lang, 'Lock it and choose a place', 'लॉक करें और जगह चुनें', 'Lock karein aur jagah chunein');
export const locking = (lang: Lang) => say(lang, 'Locking your backup…', 'बैकअप लॉक हो रहा है…', 'Backup lock ho raha hai…');
export const backupFailed = (lang: Lang) =>
  say(lang, 'The backup was not made. Please try again.', 'बैकअप नहीं बन पाया। फिर से कोशिश करें।', 'Backup nahi ban paya. Phir se koshish karein.');

// Android does not tell an app what became of a file it shared, so the person is asked.
export const savedTitle = (lang: Lang) => say(lang, 'Did you save the file?', 'क्या फ़ाइल सेव हो गई?', 'Kya file save ho gayi?');
/** The heading instead when the file has never been handed over. */
export const notSavedTitle = (lang: Lang) => say(lang, 'There is no backup yet', 'अभी बैकअप नहीं है', 'Abhi backup nahi hai');
export const savedBody = (lang: Lang) =>
  say(
    lang,
    'Sukoon cannot see where the file went. If you did not save it or send it, there is no backup yet.',
    'सुकून नहीं देख सकता कि फ़ाइल कहाँ गई। अगर आपने उसे सेव नहीं किया या भेजा नहीं, तो अभी बैकअप नहीं है।',
    'Sukoon nahi dekh sakta ki file kahan gayi. Agar aapne use save nahi kiya ya bheja nahi, toh abhi backup nahi hai.',
  );
export const savedYes = (lang: Lang) => say(lang, 'Yes, it is saved', 'हाँ, सेव हो गई', 'Haan, save ho gayi');
export const shareAgain = (lang: Lang) => say(lang, 'Choose a place again', 'फिर से जगह चुनें', 'Phir se jagah chunein');
export const shareFailed = (lang: Lang) =>
  say(
    lang,
    'The file is locked, but the phone could not open the list of places to keep it. Please try again.',
    'फ़ाइल लॉक हो गई, पर फ़ोन उसे रखने की जगहें नहीं दिखा सका। फिर से कोशिश करें।',
    'File lock ho gayi, par phone use rakhne ki jagahein nahi dikha saka. Phir se koshish karein.',
  );
export const keptToast = (lang: Lang) =>
  say(
    lang,
    'Good. Remember the password: the backup opens only with it.',
    'बढ़िया। पासवर्ड याद रखें: बैकअप सिर्फ़ उसी से खुलेगा।',
    'Badhiya. Password yaad rakhein: backup sirf usi se khulega.',
  );
export const notKeptToast = (lang: Lang) =>
  say(
    lang,
    'If you did not save the file, there is no backup yet.',
    'अगर फ़ाइल सेव नहीं की, तो अभी बैकअप नहीं है।',
    'Agar file save nahi ki, toh abhi backup nahi hai.',
  );

export const openBackupLabel = (lang: Lang) => say(lang, 'Open the backup', 'बैकअप खोलें', 'Backup kholein');
export const unlockHelp = (lang: Lang) =>
  say(
    lang,
    'Type the password you chose when you made this backup.',
    'वही पासवर्ड लिखें जो यह बैकअप बनाते समय रखा था।',
    'Wahi password likhein jo yeh backup banate samay rakha tha.',
  );
export const opening = (lang: Lang) => say(lang, 'Opening your backup…', 'बैकअप खुल रहा है…', 'Backup khul raha hai…');
export const wrongPassword = (lang: Lang) =>
  say(
    lang,
    'This password does not open the backup. Check it and try again.',
    'इस पासवर्ड से बैकअप नहीं खुला। देखकर फिर से लिखें।',
    'Is password se backup nahi khula. Dekhkar phir se likhein.',
  );
export const notABackup = (lang: Lang) =>
  say(
    lang,
    'This file is not a Sukoon backup, or it is damaged.',
    'यह सुकून का बैकअप नहीं है, या फ़ाइल ख़राब है।',
    'Yeh Sukoon ka backup nahi hai, ya file kharab hai.',
  );
export const newerBackup = (lang: Lang) =>
  say(
    lang,
    'This backup is from a newer Sukoon. Update the app first.',
    'यह बैकअप नए सुकून का है। पहले ऐप अपडेट करें।',
    'Yeh backup naye Sukoon ka hai. Pehle app update karein.',
  );
/** The phone would not hand over a file, or something else failed: nothing is known about the file itself. */
export const fileNotRead = (lang: Lang) =>
  say(
    lang,
    'The file could not be read. Please choose it again.',
    'फ़ाइल पढ़ी नहीं जा सकी। उसे फिर से चुनें।',
    'File padhi nahi ja saki. Use phir se chunein.',
  );

/** "5 people, 12 check-ins and 3 prescriptions" */
const listed = (parts: string[], and: string) => `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`;

/**
 * "This backup has 5 people, 12 check-ins, 3 prescriptions and 2 photos." Which one it is, before it
 * replaces anything. Prescriptions and photos are named only when there are some.
 */
export function whatIsInside({ people, checkins, prescriptions, photos }: BackupContents, lang: Lang): string {
  const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    counted(people, say(lang, 'person', 'व्यक्ति', 'vyakti'), say(lang, 'people', 'लोग', 'log')),
    counted(checkins, say(lang, 'check-in', 'बातचीत', 'baatcheet'), say(lang, 'check-ins', 'बातचीत', 'baatcheet')),
  ];
  if (prescriptions > 0) parts.push(counted(prescriptions, say(lang, 'prescription', 'पर्ची', 'parchi'), say(lang, 'prescriptions', 'पर्चियाँ', 'parchiyan')));
  if (photos > 0) parts.push(counted(photos, say(lang, 'photo', 'फ़ोटो', 'photo'), say(lang, 'photos', 'फ़ोटो', 'photo')));
  const ones = [people, checkins, prescriptions, photos].every((n) => n <= 1) && people === 1 && checkins === 1;
  return say(
    lang,
    `This backup has ${listed(parts, 'and')}.`,
    `इस बैकअप में ${listed(parts, 'और')} ${ones ? 'है' : 'हैं'}।`,
    `Is backup mein ${listed(parts, 'aur')} ${ones ? 'hai' : 'hain'}.`,
  );
}
/** Said when the backup is made and again before it is brought back: the gap is never a surprise later. */
export const photosNotInside = (n: number, lang: Lang) =>
  n === 1
    ? say(
        lang,
        '1 prescription photo could not be read, so it is not in this backup.',
        '1 पर्ची की फ़ोटो पढ़ी नहीं जा सकी, इसलिए वह इस बैकअप में नहीं है।',
        '1 parchi ki photo padhi nahi ja saki, isliye woh is backup mein nahi hai.',
      )
    : say(
        lang,
        `${n} prescription photos could not be read, so they are not in this backup.`,
        `${n} पर्चियों की फ़ोटो पढ़ी नहीं जा सकीं, इसलिए वे इस बैकअप में नहीं हैं।`,
        `${n} parchiyon ki photo padhi nahi ja saki, isliye woh is backup mein nahi hain.`,
      );
export const restoreQuestion = (lang: Lang) =>
  say(
    lang,
    'It replaces everything Sukoon has on this phone for this account: family, check-ins, prescriptions and your settings.',
    'इस फ़ोन पर इस खाते का सुकून का सब कुछ इससे बदल जाएगा: परिवार, बातचीत, पर्चियाँ और आपकी सेटिंग्स।',
    'Is phone par is account ka Sukoon ka sab kuch isse badal jayega: parivaar, baatcheet, parchiyan aur aapki settings.',
  );
export const restoreTurnsAiOn = (lang: Lang) =>
  say(
    lang,
    'This backup turns AI on. You can turn it off here in Settings afterwards.',
    'इस बैकअप से AI चालू हो जाएगा। बाद में यहीं सेटिंग्स में बंद कर सकते हैं।',
    'Is backup se AI chalu ho jayega. Baad mein yahin Settings mein band kar sakte hain.',
  );
export const restoreTypeWord = (lang: Lang) =>
  say(lang, 'Type RESTORE to go ahead', 'आगे बढ़ने के लिए “वापस” लिखें', 'Aage badhne ke liye WAPAS likhein');
export const restoreConfirm = (lang: Lang) => say(lang, 'Replace with the backup', 'बैकअप से बदलें', 'Backup se badlein');
export const restored = (lang: Lang) => say(lang, 'Your backup is back.', 'बैकअप वापस आ गया।', 'Backup wapas aa gaya.');
export const restoreFailed = (lang: Lang) =>
  say(
    lang,
    'The backup was not brought back. Nothing was changed.',
    'बैकअप वापस नहीं आया। कुछ नहीं बदला।',
    'Backup wapas nahi aaya. Kuch nahi badla.',
  );
export const cancel = (lang: Lang) => say(lang, 'Cancel', 'रहने दें', 'Rehne dein');

// The word is taken in any of the three languages, and the ways people spell it.
const RESTORE_WORDS = ['RESTORE', 'WAPAS', 'VAPAS', 'वापस', 'वापिस'].map((word) => word.normalize('NFC'));

/** True when the person has typed the word, in any case, with or without spaces round it. */
export const isRestoreWord = (typed: string) => RESTORE_WORDS.includes(typed.trim().normalize('NFC').toUpperCase());

/** Sukoon-backup-2026-11-04.sukoon */
export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Sukoon-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.sukoon`;
}
