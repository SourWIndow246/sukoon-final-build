// A made-up family for demos, so a demo never starts empty and never shows anyone's real records.
// Everything here is fictional. Every id starts with "sample-", which no real id can (real ids are
// fresh UUIDs), so removing the sample family touches exactly these rows and nothing else.

import { addMessage, finishCheckin, setComplaint, setDoctorFeedback, startCheckin } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers, removeMember, saveMember } from '../db/members';
import { addPrescription } from '../db/prescriptions';
import { getSetting, setSetting } from '../db/settings';
import { dayOf } from '../domain/age';
import { closingMessage, practiceResult } from '../domain/careCopy';
import { selfMember } from '../domain/family';
import { pick } from '../domain/language';
import type { Lang, Light, Member } from '../domain/types';

export const SAMPLE_PREFIX = 'sample-';

const DAY_MS = 24 * 60 * 60 * 1000;

const sampleId = (id: string) => `${SAMPLE_PREFIX}${id}`;

type Sample = Omit<Partial<Member>, 'id' | 'partnerIds' | 'parentIds'> &
  Pick<Member, 'name' | 'age' | 'relation' | 'gender' | 'face'> & { id: string; parents?: string[]; partner?: string };

function person({ id, parents = [], partner, ...over }: Sample, now: Date): Member {
  return {
    kind: 'Adult',
    bornOn: null,
    ageNotedOn: dayOf(now),
    passedAway: false,
    conditions: [],
    allergies: [],
    medicines: [],
    vaccines: '',
    familyFlags: [],
    createdAt: now.toISOString(),
    ...over,
    id: sampleId(id),
    parentIds: parents.map(sampleId),
    parentKinds: Object.fromEntries(parents.map((parent) => [sampleId(parent), 'birth' as const])),
    partnerIds: partner === undefined ? [] : [sampleId(partner)],
  };
}

/**
 * Four generations, eldest first: Savitri (in our memory), her son Vinod with Kamla, their sons Rajesh
 * and Suresh with their own families, and Shanta, who is Meena's mother. Diabetes runs from Savitri
 * through Vinod to Rajesh, high BP is on both sides. Relations the app has a chip or a label for are
 * stored as that word; the others are written in the language chosen.
 */
function family(lang: Lang, now: Date): Member[] {
  const people: Sample[] = [
    { id: 'pardadi', name: pick(lang, 'Savitri', 'सावित्री', 'Savitri'), age: 88, relation: pick(lang, 'Great-grandmother', 'परदादी', 'Pardadi'), gender: 'Female', face: 23, passedAway: true, conditions: ['Diabetes'] },
    { id: 'dadaji', name: pick(lang, 'Vinod', 'विनोद', 'Vinod'), age: 78, relation: 'Dada', gender: 'Male', face: 6, parents: ['pardadi'], partner: 'dadi', bloodGroup: 'B+', conditions: ['Diabetes', 'Hypertension'], medicines: ['Metformin'] },
    { id: 'dadi', name: pick(lang, 'Kamla', 'कमला', 'Kamla'), age: 74, relation: 'Dadi', gender: 'Female', face: 7, partner: 'dadaji', conditions: ['Thyroid'] },
    { id: 'nani', name: pick(lang, 'Shanta', 'शांता', 'Shanta'), age: 71, relation: 'Nani', gender: 'Female', face: 9, conditions: ['Hypertension'] },
    { id: 'papa', name: pick(lang, 'Rajesh', 'राजेश', 'Rajesh'), age: 52, relation: 'Papa', gender: 'Male', face: 2, parents: ['dadaji', 'dadi'], partner: 'mummy', bloodGroup: 'B+', conditions: ['Diabetes', 'Hypertension'] },
    { id: 'mummy', name: pick(lang, 'Meena', 'मीना', 'Meena'), age: 48, relation: 'Mummy', gender: 'Female', face: 5, parents: ['nani'], partner: 'papa', bloodGroup: 'O+', allergies: ['Penicillin'] },
    { id: 'chacha', name: pick(lang, 'Suresh', 'सुरेश', 'Suresh'), age: 42, relation: pick(lang, 'Uncle', 'चाचा', 'Chacha'), gender: 'Male', face: 22, parents: ['dadaji', 'dadi'], partner: 'chachi' },
    { id: 'chachi', name: pick(lang, 'Anita', 'अनीता', 'Anita'), age: 36, relation: pick(lang, 'Aunt', 'चाची', 'Chachi'), gender: 'Female', face: 15, partner: 'chacha' },
    { id: 'isha', name: pick(lang, 'Isha', 'ईशा', 'Isha'), age: 21, relation: 'Self', gender: 'Female', face: 3, parents: ['papa', 'mummy'], bloodGroup: 'O+', heightCm: 162, weightKg: 54 },
    { id: 'aarav', name: pick(lang, 'Aarav', 'आरव', 'Aarav'), age: 12, relation: 'Brother', gender: 'Male', kind: 'Child', face: 0, parents: ['papa', 'mummy'], bloodGroup: 'B+', heightCm: 148, weightKg: 39, allergies: ['Peanuts'] },
    { id: 'tara', name: pick(lang, 'Tara', 'तारा', 'Tara'), age: 0, ageMonths: 8, relation: pick(lang, 'Cousin', 'चचेरी बहन', 'Chacheri behen'), gender: 'Female', kind: 'Child', face: 16, parents: ['chacha', 'chachi'] },
  ];
  return people.map((sample) => person(sample, now));
}

type SampleCheckin = { who: string; daysAgo: number; light: Light; words: string[]; doctorNote?: string };

/** Short practice conversations: what Sukoon asked and what the family answered, in turn. */
function checkins(lang: Lang): SampleCheckin[] {
  return [
    {
      who: 'aarav',
      daysAgo: 2,
      light: 'green',
      words: pick(
        lang,
        ['What is troubling Aarav today?', 'A light cough, no fever', 'Is he eating and drinking as before?', 'Yes, he is eating well'],
        ['आरव को आज क्या तकलीफ़ है?', 'हल्की खाँसी है, बुखार नहीं', 'खाना-पीना पहले जैसा है?', 'हाँ, ठीक से खा रहा है'],
        ['Aarav ko aaj kya takleef hai?', 'Halki khansi hai, bukhar nahi', 'Khana-peena pehle jaisa hai?', 'Haan, theek se kha raha hai'],
      ),
    },
    {
      who: 'dadaji',
      daysAgo: 5,
      light: 'yellow',
      words: pick(
        lang,
        ['What is troubling Vinod today?', 'He has felt dizzy since morning', 'Has he had anything to eat and drink today?', 'A little, less than usual'],
        ['विनोद को आज क्या तकलीफ़ है?', 'सुबह से चक्कर आ रहे हैं', 'आज कुछ खाया-पिया है?', 'थोड़ा सा, रोज़ से कम'],
        ['Vinod ko aaj kya takleef hai?', 'Subah se chakkar aa rahe hain', 'Aaj kuch khaya-piya hai?', 'Thoda sa, roz se kam'],
      ),
    },
    {
      who: 'papa',
      daysAgo: 9,
      light: 'red',
      words: pick(
        lang,
        ['What is troubling Rajesh today?', 'He has chest pain and is sweating'],
        ['राजेश को आज क्या तकलीफ़ है?', 'सीने में दर्द है और पसीना आ रहा है'],
        ['Rajesh ko aaj kya takleef hai?', 'Seene mein dard hai aur paseena aa raha hai'],
      ),
      doctorNote: pick(lang, 'Tests done, kept in hospital for a day', 'जाँच हुई, एक दिन अस्पताल में रखा', 'Jaanch hui, ek din hospital mein rakha'),
    },
    {
      who: 'mummy',
      daysAgo: 13,
      light: 'green',
      words: pick(
        lang,
        ['What is troubling Meena today?', 'A headache, she slept badly last night', 'Is it the worst headache she has ever had?', 'No, it is like the ones before'],
        ['मीना को आज क्या तकलीफ़ है?', 'सिर दर्द है, कल रात नींद कम हुई', 'क्या यह अब तक का सबसे तेज़ सिर दर्द है?', 'नहीं, पहले जैसा ही है'],
        ['Meena ko aaj kya takleef hai?', 'Sir dard hai, kal raat neend kam hui', 'Kya yeh ab tak ka sabse tez sir dard hai?', 'Nahi, pehle jaisa hi hai'],
      ),
    },
  ];
}

/** True while the sample family is loaded. */
export async function hasSampleFamily(db: Db): Promise<boolean> {
  return (await listMembers(db)).some((m) => m.id.startsWith(SAMPLE_PREFIX));
}

/**
 * Add the sample family: eleven people across four generations, four finished practice check-ins over
 * the last two weeks and a prescription for Dada, all in `lang`. It keeps the language it was loaded
 * in. Isha becomes "you" unless the family already has someone who is. `already` if it is loaded.
 * Nothing is sent anywhere, and if it cannot finish, nothing of it stays.
 */
export async function loadSampleFamily(db: Db, lang: Lang = 'Hinglish', now: Date = new Date()): Promise<'loaded' | 'already'> {
  const members = await listMembers(db, now);
  if (members.some((m) => m.id.startsWith(SAMPLE_PREFIX))) return 'already';
  try {
    await addSampleFamily(db, lang, now);
  } catch (error) {
    await removeSampleFamily(db);
    throw error;
  }
  // Someone whose relation says Self is written down now: Isha's says so too, and would make it unclear.
  const self = selfMember(await getSetting(db, 'selfId'), members);
  await setSetting(db, 'selfId', self?.id ?? sampleId('isha'));
  return 'loaded';
}

async function addSampleFamily(db: Db, lang: Lang, now: Date): Promise<void> {
  const people = family(lang, now);
  for (const m of people) await saveMember(db, m, now);

  for (const sample of checkins(lang)) {
    const at = new Date(now.getTime() - sample.daysAgo * DAY_MS);
    let n = 0;
    const deps = {
      newId: () => sampleId(`${sample.who}-${sample.daysAgo}-${n++}`),
      now: () => new Date(at.getTime() + n * 60_000).toISOString(),
    };
    const member = people.find((m) => m.id === sampleId(sample.who)) as Member;
    const id = await startCheckin(db, member.id, true, deps);
    for (const [index, text] of sample.words.entries()) {
      await addMessage(db, id, { role: index % 2 === 0 ? 'assistant' : 'user', text }, deps);
    }
    await setComplaint(db, id, sample.words[1]);
    await addMessage(db, id, { role: 'assistant', text: closingMessage(sample.light, lang) }, deps);
    await finishCheckin(db, id, { ...practiceResult(sample.light, lang, member), practice: true }, deps);
    if (sample.doctorNote !== undefined) {
      await setDoctorFeedback(db, id, { verdict: 'agreed', note: sample.doctorNote }, new Date(at.getTime() + DAY_MS));
    }
  }

  await addPrescription(
    db,
    {
      memberId: sampleId('dadaji'),
      visitDate: dayOf(new Date(now.getTime() - 20 * DAY_MS)),
      doctor: pick(lang, 'Dr. Sample', 'डॉ. नमूना', 'Dr. Sample'),
      medicines: ['Metformin', 'Telma'],
      notes: pick(lang, 'Sample prescription for the demo.', 'यह दिखाने के लिए बनाया गया पर्चा है।', 'Yeh dikhane ke liye banaya gaya parcha hai.'),
      photoPath: null,
    },
    { newId: () => sampleId('rx-dadaji'), now: () => now.toISOString() },
  );
}

/** Remove the sample family and everything of theirs; a real member linked to one of them keeps everything but the link. */
export async function removeSampleFamily(db: Db): Promise<void> {
  for (const m of await listMembers(db)) {
    if (m.id.startsWith(SAMPLE_PREFIX)) await removeMember(db, m.id);
  }
}
