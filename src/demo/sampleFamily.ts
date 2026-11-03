// A made-up family for demos, so a demo never starts empty and never shows anyone's real records.
// Everything here is fictional. Every id starts with "sample-", which no real id can (real ids are
// fresh UUIDs), so removing the sample family touches exactly these rows and nothing else.

import { addMessage, finishCheckin, setDoctorFeedback, startCheckin } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers, removeMember, saveMember } from '../db/members';
import { addPrescription } from '../db/prescriptions';
import { getSetting } from '../db/settings';
import { closingMessage, practiceResult } from '../domain/careCopy';
import { isPlusSetting, placesLeft } from '../domain/plan';
import type { Light, Member } from '../domain/types';

export const SAMPLE_PREFIX = 'sample-';
export const SAMPLE_SIZE = 5;
export const SAMPLE_NEEDS_ROOM =
  'The sample family needs 5 free places. Turn on Plus in Settings, or remove someone first.';

const DAY_MS = 24 * 60 * 60 * 1000;

function person(over: Partial<Member> & Pick<Member, 'id' | 'name' | 'age' | 'relation'>, now: Date): Member {
  return {
    gender: 'Unspecified',
    kind: 'Adult',
    face: 0,
    conditions: [],
    allergies: [],
    medicines: [],
    vaccines: '',
    familyFlags: [],
    parentIds: [],
    createdAt: now.toISOString(),
    ...over,
    id: `${SAMPLE_PREFIX}${over.id}`,
  };
}

function family(now: Date): Member[] {
  return [
    person({ id: 'dadaji', name: 'Dadaji', age: 78, relation: 'Grandfather', gender: 'Male', face: 4, conditions: ['Diabetes', 'Hypertension'], medicines: ['Metformin'] }, now),
    person({ id: 'dadi', name: 'Dadi', age: 74, relation: 'Grandmother', gender: 'Female', face: 3, conditions: ['Thyroid'] }, now),
    person({ id: 'papa', name: 'Papa', age: 52, relation: 'Father', gender: 'Male', face: 2, conditions: ['Hypertension'], parentIds: ['sample-dadaji', 'sample-dadi'] }, now),
    person({ id: 'mummy', name: 'Mummy', age: 48, relation: 'Mother', gender: 'Female', face: 1, allergies: ['Penicillin'] }, now),
    person({ id: 'aarav', name: 'Aarav', age: 12, relation: 'Brother', gender: 'Male', kind: 'Child', face: 0, parentIds: ['sample-papa', 'sample-mummy'] }, now),
  ];
}

type SampleCheckin = { who: string; daysAgo: number; light: Light; words: string[]; doctorAgreed?: boolean };

// Short practice conversations: what Sukoon asked and what the family answered, in turn.
const CHECKINS: SampleCheckin[] = [
  { who: 'aarav', daysAgo: 2, light: 'green', words: ['What is troubling Aarav today?', 'Halki khansi hai, bukhar nahi', 'Is he eating and drinking as usual?', 'Haan, theek se kha raha hai'] },
  { who: 'dadaji', daysAgo: 5, light: 'yellow', words: ['What is troubling Dadaji today?', 'Subah se chakkar aa rahe hain', 'Has he had his sugar checked today?', 'Nahi, abhi tak nahi'] },
  { who: 'papa', daysAgo: 9, light: 'red', words: ['What is troubling Papa today?', 'Seene mein dard hai aur pasina aa raha hai'], doctorAgreed: true },
  { who: 'mummy', daysAgo: 13, light: 'green', words: ['What is troubling Mummy today?', 'Sir dard hai, kal raat neend kam hui', 'Is it the worst headache she has ever had?', 'Nahi, normal jaisa hai'] },
];

/** True while the sample family is loaded. */
export async function hasSampleFamily(db: Db): Promise<boolean> {
  return (await listMembers(db)).some((m) => m.id.startsWith(SAMPLE_PREFIX));
}

/**
 * Add the sample family: five people across three generations, four finished practice check-ins
 * over the last two weeks and a prescription for Dadaji. `already` if it is loaded, `no-room` when
 * the free plan has fewer than five places left. Nothing is sent anywhere.
 */
export async function loadSampleFamily(db: Db, now: Date = new Date()): Promise<'loaded' | 'already' | 'no-room'> {
  const members = await listMembers(db);
  if (members.some((m) => m.id.startsWith(SAMPLE_PREFIX))) return 'already';
  const left = placesLeft(members.length, isPlusSetting(await getSetting(db, 'plus')));
  if (left !== null && left < SAMPLE_SIZE) return 'no-room';

  for (const m of family(now)) await saveMember(db, m);

  for (const sample of CHECKINS) {
    const at = new Date(now.getTime() - sample.daysAgo * DAY_MS);
    let n = 0;
    const deps = {
      newId: () => `${SAMPLE_PREFIX}${sample.who}-${sample.daysAgo}-${n++}`,
      now: () => new Date(at.getTime() + n * 60_000).toISOString(),
    };
    const memberId = `${SAMPLE_PREFIX}${sample.who}`;
    const kind = sample.who === 'aarav' ? 'Child' : 'Adult';
    const id = await startCheckin(db, memberId, true, deps);
    for (const [index, text] of sample.words.entries()) {
      await addMessage(db, id, { role: index % 2 === 0 ? 'assistant' : 'user', text }, deps);
    }
    await addMessage(db, id, { role: 'assistant', text: closingMessage(sample.light, 'Hinglish') }, deps);
    await finishCheckin(db, id, { ...practiceResult(sample.light, 'Hinglish', { kind }), practice: true }, deps);
    if (sample.doctorAgreed) {
      await setDoctorFeedback(db, id, { verdict: 'agreed', note: 'ECG done, kept for observation' }, new Date(at.getTime() + DAY_MS));
    }
    await db.run('UPDATE checkins SET complaint = ? WHERE id = ?', [sample.words[1] ?? '', id]);
  }

  const visit = new Date(now.getTime() - 20 * DAY_MS);
  const pad = (v: number) => String(v).padStart(2, '0');
  await addPrescription(
    db,
    {
      memberId: `${SAMPLE_PREFIX}dadaji`,
      visitDate: `${visit.getFullYear()}-${pad(visit.getMonth() + 1)}-${pad(visit.getDate())}`,
      doctor: 'Dr. Sample',
      medicines: ['Metformin', 'Telma'],
      notes: 'Sample prescription for the demo.',
      photoPath: null,
    },
    { newId: () => `${SAMPLE_PREFIX}rx-dadaji`, now: () => now.toISOString() },
  );
  return 'loaded';
}

/** Remove the sample family and everything of theirs; a real member linked to one of them keeps everything but the link. */
export async function removeSampleFamily(db: Db): Promise<void> {
  for (const m of await listMembers(db)) {
    if (m.id.startsWith(SAMPLE_PREFIX)) await removeMember(db, m.id);
  }
}
