/** @jest-environment node */
// No name in the family list, in any script or common spelling, and no doctor's name may reach the
// AI, while the words a triage depends on stay exactly as they were typed.

import * as fs from 'fs';
import * as path from 'path';

import { makeNameFilter } from '../../src/ai/nameFilter';
import { openingMessage } from '../../src/domain/careCopy';
import { questionBanks } from '../../src/domain/questions';
import { CALM_PROBES, URGENT_PROBES } from '../domain/urgentProbes';

const sunita = { name: 'Sunita Sharma', relation: 'Mother' };
const rohan = { name: 'Rohan Sharma', relation: 'Son' };
const family = makeNameFilter(sunita, [rohan, { name: 'राम प्रसाद', relation: 'Grandfather' }], ['Dr. Anil Rao']);

describe('the person the check-in is about', () => {
  it.each([
    ['Sunita ko bukhar hai', 'Mother ko bukhar hai'],
    ['SUNITA SHARMA ko bukhar hai', 'Mother ko bukhar hai'],
    ['Sunitaji ko bukhar hai', 'Mother ko bukhar hai'],
    ['Sunita-ji ko bukhar hai', 'Mother-ji ko bukhar hai'],
    ['Sunita jee ko bukhar hai', 'Mother jee ko bukhar hai'],
    ['Suneeta ko bukhar hai', 'Mother ko bukhar hai'],
    ['Sunitha has a fever', 'Mother has a fever'],
    ['Suneetaji ko bukhar hai', 'Mother ko bukhar hai'],
    ['Sunitako bukhar hai', 'Mother ko bukhar hai'],
    ["Sunita's fever is high", "Mother's fever is high"],
    ['सुनीता को बुखार है', 'Mother को बुखार है'],
    ['सुनीता शर्मा को बुखार है', 'Mother को बुखार है'],
    ['सुनीताजी को बुखार है', 'Mother को बुखार है'],
    ['सुनीता जी को बुखार है', 'Mother जी को बुखार है'],
    ['सुनिता को बुखार है', 'Mother को बुखार है'],
  ])('%s', (typed, sent) => {
    expect(family.text(typed)).toBe(sent);
  });
});

describe('everyone else in the family', () => {
  it.each([
    ['Rohan ko bhi khansi hai', 'Son ko bhi khansi hai'],
    ['Rohan Sharma ko bhi khansi hai', 'Son ko bhi khansi hai'],
    ['रोहन को भी खाँसी है', 'Son को भी खाँसी है'],
    ['Ram Prasad ji ko bhi hai', 'Grandfather ji ko bhi hai'],
    ['Raam ko bhi hai', 'Grandfather ko bhi hai'],
    ['राम को भी है', 'Grandfather को भी है'],
  ])('%s', (typed, sent) => {
    expect(family.text(typed)).toBe(sent);
  });

  it('never puts a name back through a relation that holds one', () => {
    const filter = makeNameFilter(
      { name: 'Meena', relation: "Rohan's mother" },
      [{ name: 'Rohan', relation: 'Meena ka beta' }, { name: 'Kabir', relation: '' }],
    );
    const sent = [filter.relation, filter.text('Meena aur Rohan aur Kabir bimar hain, मीना भी')].join(' | ');
    expect(sent).not.toMatch(/meena|rohan|kabir|मीना/i);
    expect(sent).toContain('family member');
  });

  // Saved in one script, said in the other, in both directions.
  it.each([
    ['Savitri', 'सावित्री'], ['Vinod', 'विनोद'], ['Rajesh', 'राजेश'], ['Priya', 'प्रिया'], ['Krishna', 'कृष्ण'],
    ['Lakshmi', 'लक्ष्मी'], ['Laxmi', 'लक्ष्मी'], ['Asha', 'आशा'], ['Om', 'ओम'], ['Ram', 'राम'], ['Raj', 'राज'], ['Aarav', 'आरव'],
    ['Jaideep', 'जयदीप'], ['Sanjay', 'संजय'], ['Sandeep', 'संदीप'], ['Pooja', 'पूजा'], ['Fatima', 'फ़ातिमा'],
    ['Mohammed', 'मोहम्मद'], ['Harpreet', 'हरप्रीत'], ['Gaurav', 'गौरव'], ['Mehta', 'मेहता'], ['Singh', 'सिंह'],
    ['Aishwarya', 'ऐश्वर्या'], ['Chandni', 'चाँदनी'], ['Jyoti', 'ज्योति'], ['Vikram', 'विक्रम'], ['Neha', 'नेहा'],
    ['Kailash', 'कैलाश'], ['Divya', 'दिव्या'], ['Aditya', 'आदित्य'], ['Surya', 'सूर्य'], ['Meera', 'मीरा'],
    // These sound like an everyday word ("kaan", "ji", "weeks", "das") and are still caught.
    ['Khan', 'खान'], ['Jai', 'जय'], ['Vikas', 'विकास'], ['Yash', 'यश'], ['Ayesha', 'आयशा'], ['Verma', 'वर्मा'],
    ['Das', 'दास'], ['Lal', 'लाल'], ['Sona', 'सोना'], ['Hari', 'हरि'],
  ])('%s and %s are the same name', (latin, hindi) => {
    expect(makeNameFilter({ name: latin, relation: 'Aunt' }).text(`${hindi} को बुखार है`)).toBe('Aunt को बुखार है');
    expect(makeNameFilter({ name: hindi, relation: 'Aunt' }).text(`${latin} ko bukhar hai`)).toBe('Aunt ko bukhar hai');
  });
});

describe("a doctor's name", () => {
  it.each([
    ['Dr. Anil Rao gave it', 'doctor gave it'],
    ['dr rao ne dekha', 'doctor ne dekha'],
    ['Doctor Rao ne dekha', 'doctor ne dekha'],
    ['Rao ne dekha', 'doctor ne dekha'],
    ['डॉ. राव ने देखा', 'doctor ने देखा'],
    // Never saved anywhere, but plainly a name after a title.
    ['Dr Mehta ne dekha', 'doctor ne dekha'],
    ['Dr. K. Subramaniam said rest', 'doctor said rest'],
    ['डॉक्टर शर्मा ने देखा', 'doctor ने देखा'],
  ])('%s', (typed, sent) => {
    expect(family.text(typed)).toBe(sent);
  });

  it('keeps what a doctor said, and body words that are in a clinic name', () => {
    const filter = makeNameFilter(sunita, [], ['City Eye Hospital', 'Dr. Heena Pet']);
    for (const text of ['doctor said rest', 'Dr ne kaha aaram karo', 'eye pain since morning', 'pet mein dard', 'the hospital is far']) {
      expect(filter.text(text)).toBe(text);
    }
    expect(filter.text('City Eye Hospital mein dikhaya')).toBe('doctor mein dikhaya');
  });

  it.each(['English', 'Hindi', 'Hinglish'] as const)(
    "is taken out of the app's own opening line in %s even when that prescription is gone",
    (lang) => {
      const line = openingMessage('Sunita', undefined, new Date(2026, 11, 24), lang, undefined, {
        visitDate: '2026-10-12',
        doctor: 'Clinic Zubeida on Hill Road',
      });
      const sent = makeNameFilter(sunita).text(line);
      expect(sent).not.toMatch(/Zubeida|Hill/);
      expect(sent).toMatch(/12 \S+ 2026/);
      expect(sent).toContain('doctor');
    },
  );
});

describe('emails and phone numbers', () => {
  it.each([
    ['mail me at s.sharma81@example.com please', 'mail me at (email) please'],
    ['call 9876543210', 'call (phone number)'],
    ['call +91 98765 43210', 'call (phone number)'],
    ['call 98765-43210', 'call (phone number)'],
    ['९८७६५४३२१० पर', '(phone number) पर'],
  ])('%s', (typed, sent) => {
    expect(family.text(typed)).toBe(sent);
  });

  it.each(['112 ko call kiya', '108', 'BP 120/80, then 140 90', 'temp 100 101 102 103 104', '98.6 F', '2026-10-12'])(
    'leaves %s alone',
    (text) => expect(family.text(text)).toBe(text),
  );
});

describe('words a triage depends on', () => {
  // People whose names sound like everyday or medical words.
  const awkward = makeNameFilter({ name: 'Sunny Jai', relation: 'Brother' }, [
    { name: 'Neela', relation: 'Aunt' }, { name: 'Beena', relation: 'Aunt' }, { name: 'Sujan', relation: 'Uncle' },
    { name: 'सोना', relation: 'Aunt' }, { name: 'Ram', relation: 'Uncle' }, { name: 'Asha', relation: 'Aunt' },
    { name: 'Lal', relation: 'Uncle' }, { name: 'Das', relation: 'Uncle' }, { name: 'Khan', relation: 'Uncle' }, { name: 'Yash', relation: 'Son' },
    { name: 'Meera', relation: 'Aunt' }, { name: 'Jo', relation: 'Aunt' }, { name: 'Hari', relation: 'Uncle' },
  ]);

  it.each([
    'जी', 'ji haan', 'nahi', 'बिना खाए', 'सूजन है', 'pair mein soojan', 'नीला पड़ गया', 'hont neele hain',
    'जो कल से है', 'मेरा सिर दर्द', 'mera sar dard', 'aaram nahi hai', 'arm pain', 'jaise pehle', 'har roz',
    'लाल दाने हैं', 'दस दिन से', 'कान में दर्द', 'is ko bukhar hai', 'मुँह लाल है',
  ])('%s stays as it was typed', (text) => {
    expect(awkward.text(text)).toBe(text);
  });

  it('never changes a probe phrase or an app question', () => {
    const questions = Object.values(questionBanks).flatMap((bank) => bank.flatMap((q) => [q.message, ...q.options]));
    for (const text of [...URGENT_PROBES, ...CALM_PROBES].map((p) => p.text).concat(questions)) {
      expect(family.text(text)).toBe(text);
    }
  });
});

describe('the details lists', () => {
  it('loses exact names only, so a medicine or an allergy is never altered by a likeness', () => {
    const filter = makeNameFilter({ name: 'Sunita', relation: 'Mother' }, [{ name: 'Crosin', relation: 'Aunt' }], ['Dr Rao']);
    expect(filter.list(["Sunita's asthma", 'सुनीता', 'Crocin', 'from Dr Rao', 'dust'])).toEqual([
      "Mother's asthma", 'सुनीता', 'Crocin', 'from doctor', 'dust',
    ]);
  });
});

it('uses no regex feature the engine on the phone may lack', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/ai/nameFilter.ts'), 'utf8');
  expect(source).not.toMatch(/\(\?<[=!]/);
  expect(source).not.toMatch(/\\p\{/);
});
